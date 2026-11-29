//! E-invoice issuance request tracking for posted accounting invoices.
use crate::{
    db::Tx,
    error::{ApiError, R},
    kernel::{Actor, Kernel, Opts, Tenant},
};
use serde_json::{Map, Value, json};
use sha2::Digest;
use uuid::Uuid;

use super::{domain, persistence};

fn provider_reference_code(payload: Option<&Value>, fallback: &Uuid) -> String {
    payload
        .and_then(|value| value.get("provider_reference_code"))
        .and_then(Value::as_str)
        .filter(|value| !value.trim().is_empty())
        .map(str::to_owned)
        .unwrap_or_else(|| fallback.to_string())
}

fn next_correction_reference_code(source: &str, suffix: &str) -> String {
    let marker = format!("-{suffix}");
    if let Some((root, sequence)) = source.rsplit_once(&marker)
        && !root.is_empty()
        && let Ok(sequence) = sequence.parse::<u32>()
    {
        return format!("{root}-{suffix}{}", sequence.saturating_add(1));
    }
    format!("{source}-{suffix}1")
}

/// Queue a native SePay replacement while retaining the original invoice as
/// immutable audit evidence. The source row lock also makes duplicate submits
/// converge on the first request.
pub async fn request_replacement(
    kernel: &Kernel,
    actor: &Actor,
    tenant: &Tenant,
    original_id: &str,
    mut request_payload: Value,
    reason: &str,
) -> R<Value> {
    kernel.authorize(tenant, actor, "einvoice.einvoice.read")?;
    kernel.authorize(tenant, actor, "einvoice.einvoice.replace")?;
    let original_id = Uuid::parse_str(original_id)
        .map_err(|_| ApiError::not_found("Original e-invoice was not found"))?;
    let reason = reason.trim();
    if !(5..=255).contains(&reason.chars().count()) {
        return Err(ApiError::validation(
            "einvoice.einvoice.replace",
            vec!["A replacement reason from 5 to 255 characters is required".into()],
        ));
    }
    let payload_object = request_payload.as_object_mut().ok_or_else(|| {
        ApiError::validation(
            "einvoice.einvoice.replace",
            vec!["The complete replacement invoice payload must be a JSON object".into()],
        )
    })?;
    for field in [
        "idempotency_key",
        "provider_reference",
        "provider_state",
        "original_invoice_reference_code",
        "provider_reference_code",
        "correction_reason",
    ] {
        payload_object.remove(field);
    }
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &tenant.id, true).await?;
    let original = tx
        .query_opt(
            "SELECT invoice, provider, operation, status, request_payload FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&tenant.id, &original_id],
        )
        .await?
        .ok_or_else(|| ApiError::not_found("Original e-invoice was not found"))?;
    let invoice_id: Uuid = original.get(0);
    let provider: Option<String> = original.get(1);
    let operation: Option<String> = original.get(2);
    let status: Option<String> = original.get(3);
    let source_payload: Option<Value> = original.get(4);
    if provider
        .as_deref()
        .is_none_or(|value| !value.eq_ignore_ascii_case("sepay"))
        || !matches!(operation.as_deref(), Some("issue" | "replace"))
        || status.as_deref() != Some("issued")
    {
        return Err(ApiError::new(
            409,
            "EINVOICE_REPLACEMENT_NOT_ALLOWED",
            "Only a currently issued SePay invoice can be replaced",
        ));
    }
    let source_reference = provider_reference_code(source_payload.as_ref(), &original_id);
    let original_reference = source_reference.clone();
    let replacement_reference = next_correction_reference_code(&source_reference, "TT");
    let payload_object = request_payload
        .as_object_mut()
        .expect("replacement request payload was validated as an object");
    payload_object.insert(
        "original_invoice_reference_code".into(),
        Value::String(original_reference.clone()),
    );
    payload_object.insert(
        "provider_reference_code".into(),
        Value::String(replacement_reference),
    );
    super::validate_replacement_request_for_tenant(
        &tenant.id,
        &request_payload,
        &original_reference,
        reason,
    )?;
    if tx
        .query_opt(
            "SELECT id FROM einvoice__einvoice WHERE tenant_id = $1 AND original_einvoice = $2 AND operation = 'adjust' LIMIT 1",
            &[&tenant.id, &original_id],
        )
        .await?
        .is_some()
    {
        return Err(ApiError::new(
            409,
            "EINVOICE_CORRECTION_MODE_LOCKED",
            "This invoice already has an adjustment request and cannot use the replacement method",
        ));
    }
    let existing = tx
        .query_opt(
            "SELECT id, correction_reason, request_payload FROM einvoice__einvoice WHERE tenant_id = $1 AND original_einvoice = $2 AND operation = 'replace' LIMIT 1",
            &[&tenant.id, &original_id],
        )
        .await?;
    if let Some(existing) = existing {
        let existing_reason: Option<String> = existing.get(1);
        let existing_payload: Option<Value> = existing.get(2);
        if existing_reason.as_deref() == Some(reason)
            && existing_payload.as_ref() == Some(&request_payload)
        {
            let existing_id: Uuid = existing.get(0);
            let record = kernel
                .get_row(&tx, tenant, "einvoice.einvoice", &existing_id.to_string())
                .await?
                .map(Value::Object)
                .ok_or_else(|| ApiError::internal("Saved replacement request could not be read"))?;
            tx.commit().await?;
            return Ok(record);
        }
        return Err(ApiError::new(
            409,
            "EINVOICE_REPLACEMENT_EXISTS",
            "A replacement request already exists for this invoice; continue from that request",
        ));
    }
    let mut data = Map::new();
    data.insert("invoice".into(), Value::String(invoice_id.to_string()));
    data.insert(
        "original_einvoice".into(),
        Value::String(original_id.to_string()),
    );
    data.insert("provider".into(), Value::String("sepay".into()));
    data.insert("operation".into(), Value::String("replace".into()));
    data.insert("correction_reason".into(), Value::String(reason.to_owned()));
    data.insert("request_payload".into(), request_payload);
    data.insert("attempts".into(), Value::Number(0.into()));
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    let record = kernel
        .create_in(&tx, &Actor::System, tenant, &entity, data, &Opts::top())
        .await?;
    let id = record.get("id").and_then(Value::as_str).unwrap_or_default();
    kernel
        .audit_raw(
            &tx,
            &tenant.id,
            actor.user_id(),
            "einvoice.replace.request",
            Some(&format!("einvoice.einvoice#{id}")),
            Some(format!("original={original_id}; reason={reason}")),
        )
        .await?;
    tx.commit().await?;
    Ok(json!(record))
}

/// Correct and retry a replacement request only when no provider request was
/// accepted and no ambiguous result was recorded. Its UUID remains stable.
pub async fn update_replacement(
    kernel: &Kernel,
    actor: &Actor,
    tenant: &Tenant,
    replacement_id: &str,
    mut request_payload: Value,
    reason: &str,
) -> R<Value> {
    kernel.authorize(tenant, actor, "einvoice.einvoice.read")?;
    kernel.authorize(tenant, actor, "einvoice.einvoice.update")?;
    let replacement_id = Uuid::parse_str(replacement_id)
        .map_err(|_| ApiError::not_found("Replacement request was not found"))?;
    let reason = reason.trim();
    if !(5..=255).contains(&reason.chars().count()) {
        return Err(ApiError::validation(
            "einvoice.einvoice.replace",
            vec!["A replacement reason from 5 to 255 characters is required".into()],
        ));
    }
    let payload_object = request_payload.as_object_mut().ok_or_else(|| {
        ApiError::validation(
            "einvoice.einvoice.replace",
            vec!["The complete replacement invoice payload must be a JSON object".into()],
        )
    })?;
    for field in [
        "idempotency_key",
        "provider_reference",
        "provider_state",
        "original_invoice_reference_code",
        "provider_reference_code",
        "correction_reason",
    ] {
        payload_object.remove(field);
    }

    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &tenant.id, true).await?;
    let replacement = tx
        .query_opt(
            "SELECT invoice, original_einvoice, provider, operation, status, provider_reference, provider_response, request_payload FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&tenant.id, &replacement_id],
        )
        .await?
        .ok_or_else(|| ApiError::not_found("Replacement request was not found"))?;
    let invoice_id: Uuid = replacement.get(0);
    let original_id: Option<Uuid> = replacement.get(1);
    let provider: Option<String> = replacement.get(2);
    let operation: Option<String> = replacement.get(3);
    let status: Option<String> = replacement.get(4);
    let provider_reference: Option<String> = replacement.get(5);
    let provider_response: Option<Value> = replacement.get(6);
    let saved_payload: Option<Value> = replacement.get(7);
    let safe_to_edit = provider_response
        .as_ref()
        .is_none_or(|value| value.is_null() || value.as_object().is_some_and(Map::is_empty));
    if provider
        .as_deref()
        .is_none_or(|value| !value.eq_ignore_ascii_case("sepay"))
        || operation.as_deref() != Some("replace")
        || status.as_deref() != Some("failed")
        || provider_reference.is_some()
        || !safe_to_edit
    {
        return Err(ApiError::new(
            409,
            "EINVOICE_REPLACEMENT_LOCKED",
            "This replacement request cannot be edited because provider processing has started or its outcome is uncertain",
        ));
    }
    let original_id = original_id.ok_or_else(|| {
        ApiError::new(
            409,
            "EINVOICE_ORIGINAL_MISSING",
            "Replacement request is missing its original invoice",
        )
    })?;
    let original = tx
        .query_opt(
            "SELECT invoice, provider, operation, status, request_payload FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR SHARE",
            &[&tenant.id, &original_id],
        )
        .await?
        .ok_or_else(|| ApiError::not_found("Original e-invoice was not found"))?;
    let original_invoice: Uuid = original.get(0);
    let original_provider: Option<String> = original.get(1);
    let original_operation: Option<String> = original.get(2);
    let original_status: Option<String> = original.get(3);
    let original_payload: Option<Value> = original.get(4);
    if original_invoice != invoice_id
        || original_provider
            .as_deref()
            .is_none_or(|value| !value.eq_ignore_ascii_case("sepay"))
        || !matches!(original_operation.as_deref(), Some("issue" | "replace"))
        || original_status.as_deref() != Some("issued")
    {
        return Err(ApiError::new(
            409,
            "EINVOICE_REPLACEMENT_NOT_ALLOWED",
            "The original SePay invoice is no longer eligible for replacement",
        ));
    }
    let saved_original_reference = saved_payload
        .as_ref()
        .and_then(|value| value.get("original_invoice_reference_code"))
        .and_then(Value::as_str)
        .map(str::to_owned);
    let original_reference = saved_original_reference
        .clone()
        .unwrap_or_else(|| provider_reference_code(original_payload.as_ref(), &original_id));
    let saved_replacement_reference = saved_payload
        .as_ref()
        .and_then(|value| value.get("provider_reference_code"))
        .and_then(Value::as_str)
        .map(str::to_owned);
    let payload_object = request_payload
        .as_object_mut()
        .expect("replacement request payload was validated as an object");
    if let Some(reference) = saved_original_reference {
        payload_object.insert(
            "original_invoice_reference_code".into(),
            Value::String(reference),
        );
    }
    if let Some(reference) = saved_replacement_reference {
        payload_object.insert("provider_reference_code".into(), Value::String(reference));
    }
    super::validate_replacement_request_for_tenant(
        &tenant.id,
        &request_payload,
        &original_reference,
        reason,
    )?;
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    kernel
        .update_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &replacement_id.to_string(),
            [
                ("request_payload".into(), request_payload),
                ("correction_reason".into(), Value::String(reason.to_owned())),
            ]
            .into_iter()
            .collect(),
            &Opts::top(),
        )
        .await?;
    let record = kernel
        .act_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &replacement_id.to_string(),
            "retry_replacement",
            &Opts::top(),
        )
        .await?;
    let target = format!("einvoice.einvoice#{replacement_id}");
    kernel
        .audit_raw(
            &tx,
            &tenant.id,
            actor.user_id(),
            "einvoice.replace.edit",
            Some(&target),
            Some(format!("reason={reason}")),
        )
        .await?;
    tx.commit().await?;
    Ok(record)
}

pub async fn request_adjustment(
    kernel: &Kernel,
    actor: &Actor,
    tenant: &Tenant,
    original_id: &str,
    mut request_payload: Value,
    adjustment_type: &str,
    reason: &str,
    idempotency_key: &str,
) -> R<Value> {
    kernel.authorize(tenant, actor, "einvoice.einvoice.read")?;
    kernel.authorize(tenant, actor, "einvoice.einvoice.adjust")?;
    let original_id = Uuid::parse_str(original_id)
        .map_err(|_| ApiError::not_found("Original e-invoice was not found"))?;
    if !matches!(
        adjustment_type,
        "increase" | "decrease" | "combined" | "info"
    ) {
        return Err(ApiError::validation(
            "einvoice.einvoice.adjust",
            vec!["Choose increase, decrease, combined, or info adjustment".into()],
        ));
    }
    let reason = reason.trim();
    if !(5..=255).contains(&reason.chars().count()) {
        return Err(ApiError::validation(
            "einvoice.einvoice.adjust",
            vec!["A correction reason from 5 to 255 characters is required".into()],
        ));
    }
    let payload_object = request_payload.as_object_mut().ok_or_else(|| {
        ApiError::validation(
            "einvoice.einvoice.adjust",
            vec!["Adjustment data must be a JSON object".into()],
        )
    })?;
    for field in [
        "idempotency_key",
        "provider_reference",
        "provider_state",
        "original_invoice_reference_code",
        "provider_reference_code",
        "correction_reason",
        "adjustment_type",
    ] {
        payload_object.remove(field);
    }
    let canonical = serde_json::to_vec(&(original_id, adjustment_type, reason, &request_payload))
        .map_err(|error| ApiError::internal(error.to_string()))?;
    let request_hash = hex::encode(sha2::Sha256::digest(canonical));
    let actor_id = actor.user_id().to_owned();
    let entity_key = format!("einvoice.einvoice:adjust:{original_id}");
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &tenant.id, true).await?;
    tx.execute(
        "DELETE FROM osp_idempotency_keys WHERE tenant_id = $1 AND created_at < now() - interval '30 days'",
        &[&tenant.id],
    )
    .await?;
    let lock_key = format!(
        "idempotency:{}:{}:{}:{}",
        tenant.id, actor_id, entity_key, idempotency_key
    );
    tx.query_opt(
        "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
        &[&lock_key],
    )
    .await?;
    if let Some(saved) = tx
        .query_opt(
            "SELECT request_hash, response FROM osp_idempotency_keys WHERE tenant_id = $1 AND actor_id = $2 AND entity = $3 AND idempotency_key = $4",
            &[&tenant.id, &actor_id, &entity_key, &idempotency_key],
        )
        .await?
    {
        let saved_hash: String = saved.get(0);
        if saved_hash != request_hash {
            return Err(ApiError::new(
                409,
                "IDEMPOTENCY_KEY_REUSED",
                "Idempotency-Key was already used for different adjustment data",
            ));
        }
        let response: Value = saved.get(1);
        tx.commit().await?;
        return Ok(response);
    }
    let original = tx
        .query_opt(
            "SELECT invoice, provider, operation, status, request_payload FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&tenant.id, &original_id],
        )
        .await?
        .ok_or_else(|| ApiError::not_found("Original e-invoice was not found"))?;
    let invoice_id: Uuid = original.get(0);
    let provider: Option<String> = original.get(1);
    let operation: Option<String> = original.get(2);
    let status: Option<String> = original.get(3);
    let source_payload: Option<Value> = original.get(4);
    if provider
        .as_deref()
        .is_none_or(|value| !value.eq_ignore_ascii_case("sepay"))
        || operation.as_deref() != Some("issue")
        || !matches!(status.as_deref(), Some("issued" | "adjusted"))
    {
        return Err(ApiError::new(
            409,
            "EINVOICE_ADJUSTMENT_NOT_ALLOWED",
            "Only an issued SePay invoice can be adjusted",
        ));
    }
    if tx
        .query_opt(
            "SELECT id FROM einvoice__einvoice WHERE tenant_id = $1 AND original_einvoice = $2 AND operation = 'replace' LIMIT 1",
            &[&tenant.id, &original_id],
        )
        .await?
        .is_some()
    {
        return Err(ApiError::new(
            409,
            "EINVOICE_CORRECTION_MODE_LOCKED",
            "This invoice already has a replacement request and cannot use the adjustment method",
        ));
    }
    if tx
        .query_opt(
            "SELECT id FROM einvoice__einvoice WHERE tenant_id = $1 AND original_einvoice = $2 AND operation = 'adjust' AND (status = 'pending' OR provider_response->>'_osp_outcome_unknown' = 'true') LIMIT 1",
            &[&tenant.id, &original_id],
        )
        .await?
        .is_some()
    {
        return Err(ApiError::new(
            409,
            "EINVOICE_CORRECTION_PENDING",
            "An adjustment for this invoice is still being processed",
        ));
    }
    let source_reference = provider_reference_code(source_payload.as_ref(), &original_id);
    let original_reference = source_reference.clone();
    let adjustment_count: i64 = tx
        .query(
            "SELECT COUNT(*)::bigint FROM einvoice__einvoice WHERE tenant_id = $1 AND original_einvoice = $2 AND operation = 'adjust'",
            &[&tenant.id, &original_id],
        )
        .await?
        .first()
        .ok_or_else(|| ApiError::internal("Could not determine the adjustment sequence"))?
        .get(0);
    let adjustment_reference = format!("{source_reference}-DC{}", adjustment_count + 1);
    let payload_object = request_payload
        .as_object_mut()
        .expect("adjustment request payload was validated as an object");
    payload_object.insert(
        "original_invoice_reference_code".into(),
        Value::String(original_reference.clone()),
    );
    payload_object.insert(
        "provider_reference_code".into(),
        Value::String(adjustment_reference),
    );
    super::validate_adjustment_request_for_tenant(
        &tenant.id,
        &request_payload,
        &original_reference,
        adjustment_type,
        reason,
    )?;
    let mut data = Map::new();
    data.insert("invoice".into(), Value::String(invoice_id.to_string()));
    data.insert(
        "original_einvoice".into(),
        Value::String(original_id.to_string()),
    );
    data.insert("provider".into(), Value::String("sepay".into()));
    data.insert("operation".into(), Value::String("adjust".into()));
    data.insert("correction_reason".into(), Value::String(reason.to_owned()));
    data.insert(
        "adjustment_type".into(),
        Value::String(adjustment_type.to_owned()),
    );
    data.insert("request_payload".into(), request_payload);
    data.insert("attempts".into(), Value::Number(0.into()));
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    let record = kernel
        .create_in(&tx, &Actor::System, tenant, &entity, data, &Opts::top())
        .await?;
    let id = record.get("id").and_then(Value::as_str).unwrap_or_default();
    let target = format!("einvoice.einvoice#{id}");
    kernel
        .audit_raw(
            &tx,
            &tenant.id,
            &actor_id,
            "einvoice.adjust.request",
            Some(&target),
            Some(format!(
                "original={original_id}; type={adjustment_type}; reason={reason}"
            )),
        )
        .await?;
    tx.execute(
        "INSERT INTO osp_idempotency_keys (tenant_id, actor_id, entity, idempotency_key, request_hash, response) VALUES ($1, $2, $3, $4, $5, $6)",
        &[&tenant.id, &actor_id, &entity_key, &idempotency_key, &request_hash, &record],
    )
    .await?;
    tx.commit().await?;
    Ok(record)
}

pub async fn update_adjustment(
    kernel: &Kernel,
    actor: &Actor,
    tenant: &Tenant,
    adjustment_id: &str,
    mut request_payload: Value,
    adjustment_type: &str,
    reason: &str,
) -> R<Value> {
    kernel.authorize(tenant, actor, "einvoice.einvoice.read")?;
    kernel.authorize(tenant, actor, "einvoice.einvoice.update")?;
    let adjustment_id = Uuid::parse_str(adjustment_id)
        .map_err(|_| ApiError::not_found("Adjustment request was not found"))?;
    if !matches!(
        adjustment_type,
        "increase" | "decrease" | "combined" | "info"
    ) {
        return Err(ApiError::validation(
            "einvoice.einvoice.adjust",
            vec!["Choose increase, decrease, combined, or info adjustment".into()],
        ));
    }
    let reason = reason.trim();
    if !(5..=255).contains(&reason.chars().count()) {
        return Err(ApiError::validation(
            "einvoice.einvoice.adjust",
            vec!["A correction reason from 5 to 255 characters is required".into()],
        ));
    }
    let payload_object = request_payload.as_object_mut().ok_or_else(|| {
        ApiError::validation(
            "einvoice.einvoice.adjust",
            vec!["Adjustment data must be a JSON object".into()],
        )
    })?;
    for field in [
        "idempotency_key",
        "provider_reference",
        "provider_state",
        "original_invoice_reference_code",
        "provider_reference_code",
        "correction_reason",
        "adjustment_type",
    ] {
        payload_object.remove(field);
    }
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &tenant.id, true).await?;
    let adjustment = tx
        .query_opt(
            "SELECT invoice, original_einvoice, provider, operation, status, provider_reference, provider_response, request_payload FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&tenant.id, &adjustment_id],
        )
        .await?
        .ok_or_else(|| ApiError::not_found("Adjustment request was not found"))?;
    let invoice_id: Uuid = adjustment.get(0);
    let original_id: Option<Uuid> = adjustment.get(1);
    let provider: Option<String> = adjustment.get(2);
    let operation: Option<String> = adjustment.get(3);
    let status: Option<String> = adjustment.get(4);
    let provider_reference: Option<String> = adjustment.get(5);
    let provider_response: Option<Value> = adjustment.get(6);
    let saved_payload: Option<Value> = adjustment.get(7);
    let response_clear = provider_response
        .as_ref()
        .is_none_or(|value| value.is_null() || value.as_object().is_some_and(Map::is_empty));
    if provider
        .as_deref()
        .is_none_or(|value| !value.eq_ignore_ascii_case("sepay"))
        || operation.as_deref() != Some("adjust")
        || status.as_deref() != Some("failed")
        || provider_reference.is_some()
        || !response_clear
    {
        return Err(ApiError::new(
            409,
            "EINVOICE_ADJUSTMENT_LOCKED",
            "This adjustment cannot be edited because provider processing has started or its outcome is uncertain",
        ));
    }
    let original_id = original_id.ok_or_else(|| {
        ApiError::new(
            409,
            "EINVOICE_ORIGINAL_MISSING",
            "Adjustment request is missing its original invoice",
        )
    })?;
    let original = tx
        .query_opt(
            "SELECT invoice, provider, operation, status, request_payload FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR SHARE",
            &[&tenant.id, &original_id],
        )
        .await?
        .ok_or_else(|| ApiError::not_found("Original e-invoice was not found"))?;
    let original_invoice: Uuid = original.get(0);
    let original_provider: Option<String> = original.get(1);
    let original_operation: Option<String> = original.get(2);
    let original_status: Option<String> = original.get(3);
    let original_payload: Option<Value> = original.get(4);
    if original_invoice != invoice_id
        || original_provider
            .as_deref()
            .is_none_or(|value| !value.eq_ignore_ascii_case("sepay"))
        || original_operation.as_deref() != Some("issue")
        || !matches!(original_status.as_deref(), Some("issued" | "adjusted"))
    {
        return Err(ApiError::new(
            409,
            "EINVOICE_ADJUSTMENT_NOT_ALLOWED",
            "The original SePay invoice is no longer eligible for adjustment",
        ));
    }
    let saved_original_reference = saved_payload
        .as_ref()
        .and_then(|value| value.get("original_invoice_reference_code"))
        .and_then(Value::as_str)
        .map(str::to_owned);
    let original_reference = saved_original_reference
        .clone()
        .unwrap_or_else(|| provider_reference_code(original_payload.as_ref(), &original_id));
    let saved_correction_reference = saved_payload
        .as_ref()
        .and_then(|value| value.get("provider_reference_code"))
        .and_then(Value::as_str)
        .map(str::to_owned);
    let payload_object = request_payload
        .as_object_mut()
        .expect("adjustment request payload was validated as an object");
    if let Some(reference) = saved_original_reference {
        payload_object.insert(
            "original_invoice_reference_code".into(),
            Value::String(reference),
        );
    }
    if let Some(reference) = saved_correction_reference {
        payload_object.insert("provider_reference_code".into(), Value::String(reference));
    }
    super::validate_adjustment_request_for_tenant(
        &tenant.id,
        &request_payload,
        &original_reference,
        adjustment_type,
        reason,
    )?;
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    kernel
        .update_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &adjustment_id.to_string(),
            [
                ("request_payload".into(), request_payload),
                ("correction_reason".into(), Value::String(reason.to_owned())),
                (
                    "adjustment_type".into(),
                    Value::String(adjustment_type.to_owned()),
                ),
            ]
            .into_iter()
            .collect(),
            &Opts::top(),
        )
        .await?;
    let record = kernel
        .act_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &adjustment_id.to_string(),
            "retry_adjustment",
            &Opts::top(),
        )
        .await?;
    let target = format!("einvoice.einvoice#{adjustment_id}");
    kernel
        .audit_raw(
            &tx,
            &tenant.id,
            actor.user_id(),
            "einvoice.adjust.edit",
            Some(&target),
            Some(format!("type={adjustment_type}; reason={reason}")),
        )
        .await?;
    tx.commit().await?;
    Ok(record)
}

pub async fn handle_source_event(
    kernel: &Kernel,
    tx: &Tx<'_>,
    tenant: &Tenant,
    event_type: &str,
    document: &Value,
    event_id: Uuid,
    depth: u32,
) -> R<bool> {
    if !tenant.has_module("einvoice") {
        return Ok(false);
    }
    if event_type != "accounting.invoice.posted" {
        return Ok(false);
    }
    let invoice = domain::posted_invoice_id(event_type, document).ok_or_else(|| {
        ApiError::validation(
            event_type,
            vec!["Sự kiện ghi sổ hóa đơn phải có mã UUID hợp lệ".into()],
        )
    })?;

    match persistence::lock_posted_invoice(tx, tenant, invoice).await? {
        Some(true) => return Ok(true),
        Some(false) => {}
        None => {
            return Err(ApiError::validation(
                event_type,
                vec![
                    "Chỉ có thể phát hành hóa đơn điện tử từ hóa đơn đã ghi sổ trong doanh nghiệp"
                        .into(),
                ],
            ));
        }
    }

    let mut data = Map::new();
    data.insert("invoice".into(), Value::String(invoice.to_string()));
    let provider_code = provider_code(tenant);
    let mut request_payload = document.clone();
    if provider_code.as_deref() == Some("sepay") {
        enrich_sepay_invoice(tx, tenant, invoice, &mut request_payload).await?;
    }
    data.insert("request_payload".into(), request_payload);
    if let Some(provider) = provider_code {
        data.insert("provider".into(), Value::String(provider));
    }
    data.insert("attempts".into(), Value::Number(0.into()));
    data.insert("operation".into(), Value::String("issue".into()));
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    kernel
        .create_in(
            tx,
            &Actor::System,
            tenant,
            &entity,
            data,
            &Opts {
                depth: Some(depth + 1),
                causation: Some(event_id),
                silent: false,
            },
        )
        .await?;
    Ok(true)
}

/// Resolve the production worker's selected provider and persist it with the
/// immutable request so a later default change cannot reroute queued invoices.
fn provider_code(tenant: &Tenant) -> Option<String> {
    if let Some(provider) = tenant
        .setting_str("einvoiceProvider")
        .map(str::trim)
        .filter(|provider| !provider.is_empty())
    {
        return Some(provider.to_ascii_lowercase());
    }
    if let Some(provider) = std::env::var("OSP_EINVOICE_DEFAULT_PROVIDER")
        .ok()
        .map(|value| value.trim().to_ascii_lowercase())
        .filter(|value| !value.is_empty())
    {
        return Some(provider);
    }
    if std::env::var("OSP_EINVOICE_ENDPOINT")
        .ok()
        .is_some_and(|value| !value.trim().is_empty())
    {
        return Some(
            std::env::var("OSP_EINVOICE_PROVIDER")
                .ok()
                .map(|value| value.trim().to_ascii_lowercase())
                .filter(|value| !value.is_empty())
                .unwrap_or_else(|| "rest".into()),
        );
    }
    std::env::var("OSP_SEPAY_EINVOICE_CLIENT_ID")
        .is_ok()
        .then(|| "sepay".into())
}

/// Snapshot only verified buyer/product reference data into the durable job.
/// Tax values are copied from the posted invoice lines; they are never inferred.
async fn enrich_sepay_invoice(
    tx: &Tx<'_>,
    tenant: &Tenant,
    invoice_id: Uuid,
    request: &mut Value,
) -> R<()> {
    let buyer = tx
        .query_opt(
            "SELECT p.name, p.tax_code, p.address, p.email, p.phone, currency.code FROM accounting__invoice i JOIN master_data__party p ON p.tenant_id=i.tenant_id AND p.id=i.party LEFT JOIN master_data__currency currency ON currency.tenant_id=i.tenant_id AND currency.id=i.currency WHERE i.tenant_id=$1 AND i.id=$2",
            &[&tenant.id, &invoice_id],
        )
        .await?;
    if let Some(buyer) = buyer {
        let name: String = buyer.get(0);
        let tax_code: Option<String> = buyer.get(1);
        let address: Option<String> = buyer.get(2);
        let email: Option<String> = buyer.get(3);
        let phone: Option<String> = buyer.get(4);
        let currency: Option<String> = buyer.get(5);
        let mut buyer_data = serde_json::Map::new();
        buyer_data.insert("name".into(), Value::String(name));
        for (field, value) in [
            ("tax_code", tax_code),
            ("address", address),
            ("email", email),
            ("phone", phone),
        ] {
            if let Some(value) = value.filter(|value| !value.trim().is_empty()) {
                buyer_data.insert(field.into(), Value::String(value));
            }
        }
        if let Some(request) = request.as_object_mut() {
            request.insert("buyer".into(), Value::Object(buyer_data));
            if let Some(currency) = currency {
                request.insert("currency_code".into(), Value::String(currency));
            }
        }
    }
    let invoice_tax_rate = request.get("tax_rate").cloned();
    let lines = request.get_mut("lines").and_then(Value::as_array_mut);
    if let Some(lines) = lines {
        for line in lines {
            let Some(object) = line.as_object_mut() else {
                continue;
            };
            let product_id = object
                .get("product")
                .and_then(Value::as_str)
                .and_then(|value| Uuid::parse_str(value).ok());
            if let Some(product_id) = product_id {
                if let Some(product) = tx
                    .query_opt(
                        "SELECT name, sku, uom FROM master_data__product WHERE tenant_id=$1 AND id=$2",
                        &[&tenant.id, &product_id],
                    )
                    .await?
                {
                    let name: String = product.get(0);
                    let sku: Option<String> = product.get(1);
                    let uom: Option<Uuid> = product.get(2);
                    object.entry("item_name").or_insert(Value::String(name));
                    if let Some(sku) = sku.filter(|value| !value.trim().is_empty()) {
                        object.entry("item_code").or_insert(Value::String(sku));
                    }
                    if let Some(uom) = uom
                        && let Some(unit) = tx.query_opt(
                            "SELECT name FROM master_data__uom WHERE tenant_id=$1 AND id=$2",
                            &[&tenant.id, &uom],
                        ).await?
                    {
                        let name: String = unit.get(0);
                        object.entry("unit").or_insert(Value::String(name));
                    }
                }
            }
            if let Some(rate) = invoice_tax_rate.clone() {
                object.entry("tax_rate").or_insert(rate);
            }
        }
    }
    Ok(())
}
