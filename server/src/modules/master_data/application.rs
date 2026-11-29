//! Normalize shared party, product, and reference data identities.
use crate::kernel::Tenant;
use chrono::{NaiveDate, Utc};
use serde_json::{Map, Value};

/// Choose the business date used when deciding whether a tax code can be applied.
/// Backdated invoices and orders use their own document date; other flows use the
/// tenant's business timezone so a UTC date boundary cannot expire a code early.
pub fn effective_tax_date(tenant: &Tenant, document: &Map<String, Value>) -> String {
    for field in ["invoice_date", "order_date", "date", "issue_date"] {
        if let Some(date) = document
            .get(field)
            .and_then(Value::as_str)
            .filter(|value| NaiveDate::parse_from_str(value, "%Y-%m-%d").is_ok())
        {
            return date.to_owned();
        }
    }
    let timezone = tenant.business_timezone();
    Utc::now()
        .with_timezone(&timezone)
        .date_naive()
        .format("%Y-%m-%d")
        .to_string()
}

/// Return a user-facing error when a dated tax code is outside its effective range.
pub fn tax_validity_message(
    name: &str,
    valid_from: Option<&str>,
    valid_until: Option<&str>,
    effective_date: &str,
) -> Option<String> {
    let date = NaiveDate::parse_from_str(effective_date, "%Y-%m-%d").ok()?;
    if let Some(start) = valid_from {
        if NaiveDate::parse_from_str(start, "%Y-%m-%d").is_ok_and(|start| date < start) {
            return Some(format!(
                "Thuế {name} chưa có hiệu lực vào ngày {effective_date}"
            ));
        }
    }
    if let Some(end) = valid_until {
        if NaiveDate::parse_from_str(end, "%Y-%m-%d").is_ok_and(|end| date > end) {
            return Some(format!("Thuế {name} đã hết hiệu lực từ ngày {end}"));
        }
    }
    None
}

pub fn prepare_document(entity: &str, document: &mut Map<String, Value>) -> Vec<String> {
    let (fields, required): (&[&str], &[&str]) = match entity {
        "party" => (
            &["name", "email", "phone", "tax_code", "address"],
            &["name"],
        ),
        "contact" => (&["name", "title", "phone", "email"], &["name"]),
        "product" => (
            &["sku", "barcode", "name", "uom", "category"],
            &["sku", "name"],
        ),
        "product_category" => (&["name"], &["name"]),
        "uom" => (&["name"], &["name"]),
        "branch" => (&["name", "code", "address"], &["name"]),
        "currency" => (&["code", "name"], &["code"]),
        "tax" => (&["name"], &["name"]),
        _ => return Vec::new(),
    };
    let mut errors = Vec::new();
    for field in fields {
        if let Some(value) = document
            .get(*field)
            .and_then(Value::as_str)
            .map(|value| value.trim().to_owned())
        {
            let normalized = match *field {
                "email" => value.to_ascii_lowercase(),
                "sku" | "barcode" | "code" | "tax_code" => value.to_ascii_uppercase(),
                _ => value,
            };
            if required.contains(field) && normalized.is_empty() {
                errors.push(format!("{field} cannot be empty"));
            }
            document.insert((*field).into(), Value::String(normalized));
        }
    }
    errors
}
