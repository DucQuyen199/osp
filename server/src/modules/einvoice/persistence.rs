//! Tenant-scoped locking and deduplication for e-invoice requests.
use crate::{db::Tx, error::R, kernel::Tenant};
use serde_json::Value;
use uuid::Uuid;

pub async fn validate_persistence(
    tx: &Tx<'_>,
    tenant: &Tenant,
    entity: &str,
    action: &str,
    document: &Value,
) -> R<Vec<String>> {
    if entity != "einvoice" {
        return Ok(Vec::new());
    }
    let mut errors = Vec::new();
    if action == "cancel_requested"
        && document
            .get("provider")
            .and_then(Value::as_str)
            .is_some_and(|provider| provider.trim().eq_ignore_ascii_case("sepay"))
    {
        errors.push(
            "SePay chưa hỗ trợ hủy hóa đơn điện tử qua OSP. Hóa đơn vẫn giữ trạng thái đã phát hành.".into(),
        );
    }
    if matches!(
        action,
        "created"
            | "issued"
            | "retry"
            | "retry_due"
            | "retry_cancellation"
            | "retry_cancellation_due"
            | "retry_replacement"
            | "retry_replacement_due"
            | "retry_adjustment"
            | "retry_adjustment_due"
    ) {
        let invoice_id = document
            .get("invoice")
            .and_then(Value::as_str)
            .and_then(|value| Uuid::parse_str(value).ok());
        let invoice_is_posted = if let Some(invoice_id) = invoice_id {
            tx.query_opt(
                "SELECT id FROM accounting__invoice WHERE tenant_id = $1 AND id = $2 AND status IN ('posted', 'partially_paid', 'partially_settled', 'paid', 'settled') FOR SHARE",
                &[&tenant.id, &invoice_id],
            )
            .await?
            .is_some()
        } else {
            false
        };
        if !invoice_is_posted {
            errors.push("The source accounting invoice must still be posted".into());
        }
        if action == "created" {
            if document.get("request_payload").is_none_or(Value::is_null) {
                errors.push("An immutable invoice request snapshot is required".into());
            }
            let operation = document
                .get("operation")
                .and_then(Value::as_str)
                .unwrap_or("issue");
            if let Some(invoice_id) = invoice_id.filter(|_| operation == "issue") {
                let lock_key = format!("einvoice:{}:{invoice_id}", tenant.id);
                tx.query_one_row(
                    "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
                    &[&lock_key],
                )
                .await?;
                if tx
                    .query_opt(
                        "SELECT id FROM einvoice__einvoice WHERE tenant_id = $1 AND invoice = $2 LIMIT 1 FOR UPDATE",
                        &[&tenant.id, &invoice_id],
                    )
                    .await?
                    .is_some()
                {
                    errors.push("An e-invoice request already exists for this accounting invoice".into());
                }
            }
            if matches!(operation, "replace" | "adjust") {
                let original_id = document
                    .get("original_einvoice")
                    .and_then(Value::as_str)
                    .and_then(|value| Uuid::parse_str(value).ok());
                let original = if let Some(original_id) = original_id {
                    tx.query_opt(
                        "SELECT invoice, provider, operation, status FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR SHARE",
                        &[&tenant.id, &original_id],
                    )
                    .await?
                } else {
                    None
                };
                if let (Some(invoice_id), Some(original)) = (invoice_id, original) {
                    let original_invoice: Uuid = original.get(0);
                    let original_provider: Option<String> = original.get(1);
                    let original_operation: Option<String> = original.get(2);
                    let original_status: Option<String> = original.get(3);
                    let eligible_status = if operation == "adjust" {
                        matches!(original_status.as_deref(), Some("issued" | "adjusted"))
                    } else {
                        original_status.as_deref() == Some("issued")
                    };
                    let eligible_operation = if operation == "adjust" {
                        original_operation.as_deref() == Some("issue")
                    } else {
                        matches!(original_operation.as_deref(), Some("issue" | "replace"))
                    };
                    if original_invoice != invoice_id
                        || original_provider
                            .as_deref()
                            .is_none_or(|value| !value.eq_ignore_ascii_case("sepay"))
                        || !eligible_operation
                        || !eligible_status
                    {
                        errors.push(if operation == "adjust" {
                            "Only an issued SePay invoice can be adjusted".into()
                        } else {
                            "Only a currently issued SePay invoice can be replaced".into()
                        });
                    }
                    let conflicting_operation = if operation == "adjust" {
                        "replace"
                    } else {
                        "adjust"
                    };
                    if tx
                        .query_opt(
                            "SELECT id FROM einvoice__einvoice WHERE tenant_id = $1 AND original_einvoice = $2 AND operation = $3 LIMIT 1 FOR UPDATE",
                            &[&tenant.id, &original_id.unwrap_or_default(), &conflicting_operation],
                        )
                        .await?
                        .is_some()
                    {
                        errors.push("The correction method is already locked for this invoice".into());
                    }
                    if operation == "replace"
                        && tx
                            .query_opt(
                                "SELECT id FROM einvoice__einvoice WHERE tenant_id = $1 AND original_einvoice = $2 AND operation = 'replace' LIMIT 1 FOR UPDATE",
                                &[&tenant.id, &original_id.unwrap_or_default()],
                            )
                            .await?
                            .is_some()
                    {
                        errors.push("A replacement request already exists for this invoice".into());
                    }
                } else {
                    errors.push("The original SePay e-invoice does not exist".into());
                }
                if document
                    .get("correction_reason")
                    .and_then(Value::as_str)
                    .is_none_or(|value| !(5..=255).contains(&value.trim().chars().count()))
                {
                    errors.push("A correction reason from 5 to 255 characters is required".into());
                }
                if operation == "adjust"
                    && !matches!(
                        document.get("adjustment_type").and_then(Value::as_str),
                        Some("increase" | "decrease" | "combined" | "info")
                    )
                {
                    errors.push("A valid SePay adjustment type is required".into());
                }
            }
        }
    }
    if matches!(action, "replaced" | "adjusted") {
        let original_id = document
            .get("id")
            .and_then(Value::as_str)
            .and_then(|value| Uuid::parse_str(value).ok());
        if let Some(original_id) = original_id {
            let child_operation = if action == "replaced" {
                "replace"
            } else {
                "adjust"
            };
            let child_status = "issued";
            let replacement_exists = tx
                .query_opt(
                    "SELECT id FROM einvoice__einvoice WHERE tenant_id = $1 AND original_einvoice = $2 AND operation = $3 AND status = $4 LIMIT 1 FOR SHARE",
                    &[&tenant.id, &original_id, &child_operation, &child_status],
                )
                .await?
                .is_some();
            if !replacement_exists {
                errors.push(if action == "replaced" {
                    "A successful replacement invoice is required before marking this invoice replaced".into()
                } else {
                    "A successful adjustment invoice is required before marking this invoice adjusted".into()
                });
            }
        }
    }
    if action == "issued" {
        if let (Some(provider), Some(number)) = (
            document.get("provider").and_then(Value::as_str),
            document.get("number").and_then(Value::as_str),
        ) {
            let provider = provider.trim();
            let number = number.trim();
            let serial = document
                .get("serial")
                .and_then(Value::as_str)
                .unwrap_or_default()
                .trim();
            let lock_key = format!(
                "einvoice.number:{}:{}:{}:{}",
                tenant.id,
                provider.to_ascii_lowercase(),
                serial.to_ascii_lowercase(),
                number.to_ascii_lowercase()
            );
            tx.query_one_row(
                "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
                &[&lock_key],
            )
            .await?;
            let current_id = document
                .get("id")
                .and_then(Value::as_str)
                .and_then(|value| Uuid::parse_str(value).ok());
            if tx
                .query_opt(
                    "SELECT id FROM einvoice__einvoice WHERE tenant_id = $1 AND lower(btrim(provider)) = lower(btrim($2)) AND lower(btrim(COALESCE(serial, ''))) = lower(btrim($3)) AND lower(btrim(number)) = lower(btrim($4)) AND status IN ('issued', 'replaced', 'adjusted', 'cancelled') AND ($5::uuid IS NULL OR id <> $5) LIMIT 1 FOR UPDATE",
                    &[&tenant.id, &provider, &serial, &number, &current_id],
                )
                .await?
                .is_some()
            {
                errors.push("This provider, series, and invoice number are already registered".into());
            }
        }
    }
    Ok(errors)
}

/// Lock the source invoice and return whether an issuance request already exists.
pub async fn lock_posted_invoice(tx: &Tx<'_>, tenant: &Tenant, invoice: Uuid) -> R<Option<bool>> {
    let lock_key = format!("einvoice:{}:{invoice}", tenant.id);
    tx.query_one_row(
        "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
        &[&lock_key],
    )
    .await?;

    let Some(row) = tx
        .query_opt(
            "SELECT status FROM accounting__invoice WHERE tenant_id = $1 AND id = $2 FOR SHARE",
            &[&tenant.id, &invoice],
        )
        .await?
    else {
        return Ok(None);
    };
    let status: String = row.get(0);
    if status != "posted" {
        return Ok(None);
    }

    let existing = tx
        .query_opt(
            "SELECT id FROM einvoice__einvoice WHERE tenant_id = $1 AND invoice = $2 FOR UPDATE",
            &[&tenant.id, &invoice],
        )
        .await?
        .is_some();
    Ok(Some(existing))
}
