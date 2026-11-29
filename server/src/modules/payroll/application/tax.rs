use crate::{
    db::Tx,
    error::{ApiError, R},
    kernel::{Actor, Kernel, Opts, Tenant},
    money,
};
use chrono::NaiveDate;
use rust_decimal::{Decimal, RoundingStrategy};
use serde_json::{Map, Value, json};
use uuid::Uuid;

#[derive(Clone)]
pub(in crate::modules::payroll) struct TaxBand {
    pub upper: Option<Decimal>,
    pub rate: Decimal,
}

#[derive(Clone)]
pub(in crate::modules::payroll) struct TaxPolicy {
    pub id: Uuid,
    pub personal_allowance: Decimal,
    pub dependent_allowance: Decimal,
    pub nonresident_rate: Decimal,
    pub rounding_unit: Decimal,
    pub resident_brackets: Vec<TaxBand>,
}

impl Kernel {
    pub(crate) async fn seed_default_vietnam_2026_tax_policy(
        &self,
        tx: &Tx<'_>,
        tenant: &Tenant,
    ) -> R<bool> {
        let entity = self.ent(tenant, "payroll.tax_policy")?;
        let start = NaiveDate::from_ymd_opt(2026, 1, 1)
            .ok_or_else(|| ApiError::internal("Invalid Vietnam PIT policy start date"))?;
        let end = NaiveDate::from_ymd_opt(2026, 12, 31)
            .ok_or_else(|| ApiError::internal("Invalid Vietnam PIT policy end date"))?;
        tx.query_opt(
            "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
            &[&format!("payroll-policy-calendar:{}", tenant.id)],
        )
        .await?;
        if tx
            .query_opt(
                "SELECT 1 FROM payroll__tax_policy WHERE tenant_id = $1 AND effective_from <= $3 AND COALESCE(effective_to, '9999-12-31'::date) >= $2 LIMIT 1 FOR UPDATE",
                &[&tenant.id, &start, &end],
            )
            .await?
            .is_some()
        {
            return Ok(false);
        }
        let tax_account = tx
            .query_opt(
                "SELECT id FROM accounting__account WHERE tenant_id = $1 AND code = '3335' AND kind = 'liability' ORDER BY created_at LIMIT 1 FOR SHARE",
                &[&tenant.id],
            )
            .await?
            .map(|row| row.get::<_, Uuid>(0))
            .ok_or_else(|| {
                ApiError::new(
                    409,
                    "PAYROLL_TAX_ACCOUNT_MISSING",
                    "Cần có tài khoản thuế TNCN 3335 trước khi cài chính sách payroll Việt Nam 2026",
                )
            })?;
        let data = json!({
            "name": "Việt Nam — PIT tiền lương 2026",
            "legal_basis": "Luật 109/2025/QH15; Nghị quyết 110/2025/UBTVQH15; Nghị định 253/2026/NĐ-CP",
            "source_url": "https://vanban.chinhphu.vn/?classid=1&docid=216495&orggroupid=1&pageid=27160",
            "effective_from": start.to_string(),
            "effective_to": end.to_string(),
            "personal_allowance": 15500000,
            "dependent_allowance": 6200000,
            "resident_brackets": [
                { "upper": 10000000, "rate": 5 },
                { "upper": 30000000, "rate": 10 },
                { "upper": 60000000, "rate": 20 },
                { "upper": 100000000, "rate": 30 },
                { "upper": null, "rate": 35 }
            ],
            "nonresident_rate": 20,
            "rounding_unit": 1,
            "tax_account": tax_account.to_string()
        })
        .as_object()
        .cloned()
        .unwrap_or_else(Map::new);
        let created = self
            .create_in(
                tx,
                &Actor::System,
                tenant,
                &entity,
                data,
                &Opts::silent_top(),
            )
            .await?;
        let policy_id = created
            .get("id")
            .and_then(Value::as_str)
            .ok_or_else(|| ApiError::internal("Seeded payroll tax policy has no id"))?;
        self.act_in(
            tx,
            &Actor::System,
            tenant,
            &entity,
            policy_id,
            "approved",
            &Opts::silent_top(),
        )
        .await?;
        Ok(true)
    }
}

fn tax_policy_error(message: &str) -> crate::error::ApiError {
    crate::error::ApiError::validation("payroll.tax_policy", vec![message.into()])
}

fn row_decimal(row: &tokio_postgres::Row, column: usize, field: &str) -> R<Decimal> {
    let value: String = row.get(column);
    money::decimal_str(&value).ok_or_else(|| {
        crate::error::ApiError::validation(
            "payroll.tax_policy",
            vec![format!(
                "Stored tax policy {field} exceeds the supported decimal range"
            )],
        )
    })
}

pub(in crate::modules::payroll) async fn load_tax_policy(
    tx: &Tx<'_>,
    tenant: &Tenant,
    as_of: chrono::NaiveDate,
) -> R<Option<TaxPolicy>> {
    let Some(row) = tx
        .query_opt(
            "SELECT id, personal_allowance::text, dependent_allowance::text, resident_brackets, nonresident_rate::text, rounding_unit::text FROM payroll__tax_policy WHERE tenant_id = $1 AND status = 'approved' AND effective_from <= $2 AND (effective_to IS NULL OR effective_to >= $2) ORDER BY effective_from DESC, created_at DESC LIMIT 1 FOR SHARE",
            &[&tenant.id, &as_of],
        )
        .await?
    else {
        return Ok(None);
    };
    let bracket_value: Value = row.get(3);
    let mut resident_brackets = Vec::new();
    for band in bracket_value.as_array().into_iter().flatten() {
        let rate = band
            .get("rate")
            .and_then(money::decimal)
            .ok_or_else(|| tax_policy_error("Approved tax policy contains an invalid tax rate"))?;
        let upper = match band.get("upper") {
            None | Some(Value::Null) => None,
            Some(value) => Some(money::decimal(value).ok_or_else(|| {
                tax_policy_error("Approved tax policy contains an invalid bracket limit")
            })?),
        };
        if !(Decimal::ZERO..=Decimal::ONE_HUNDRED).contains(&rate)
            || upper.is_some_and(|limit| limit <= Decimal::ZERO)
        {
            return Err(tax_policy_error(
                "Approved tax policy contains an invalid tax bracket",
            ));
        }
        resident_brackets.push(TaxBand { upper, rate });
    }
    if resident_brackets.is_empty()
        || resident_brackets
            .last()
            .is_some_and(|band| band.upper.is_some())
    {
        return Err(tax_policy_error(
            "Approved resident tax brackets must end with an unbounded final band",
        ));
    }
    let policy = TaxPolicy {
        id: row.get(0),
        personal_allowance: row_decimal(&row, 1, "personal allowance")?,
        dependent_allowance: row_decimal(&row, 2, "dependent allowance")?,
        resident_brackets,
        nonresident_rate: row_decimal(&row, 4, "nonresident rate")?,
        rounding_unit: row_decimal(&row, 5, "rounding unit")?,
    };
    if policy.personal_allowance < Decimal::ZERO
        || policy.dependent_allowance < Decimal::ZERO
        || !(Decimal::ZERO..=Decimal::ONE_HUNDRED).contains(&policy.nonresident_rate)
        || policy.rounding_unit <= Decimal::ZERO
    {
        return Err(tax_policy_error(
            "Approved tax policy contains invalid values",
        ));
    }
    Ok(Some(policy))
}

pub(in crate::modules::payroll) fn calculate_income_tax(
    policy: &TaxPolicy,
    residency: &str,
    dependent_count: i32,
    taxable_gross: Decimal,
) -> R<(Decimal, Decimal)> {
    if taxable_gross < Decimal::ZERO || dependent_count < 0 {
        return Err(crate::error::ApiError::validation(
            "payroll.payslip",
            vec!["Tax calculation inputs must be non-negative".into()],
        ));
    }
    let taxable_income = match residency {
        "resident" => {
            let dependent_allowance = policy
                .dependent_allowance
                .checked_mul(Decimal::from(dependent_count))
                .ok_or_else(|| {
                    tax_policy_error("Dependent allowance exceeds the supported range")
                })?;
            taxable_gross
                .checked_sub(policy.personal_allowance)
                .and_then(|amount| amount.checked_sub(dependent_allowance))
                .ok_or_else(|| tax_policy_error("Taxable income exceeds the supported range"))?
                .max(Decimal::ZERO)
        }
        "nonresident" => taxable_gross,
        "exempt" => Decimal::ZERO,
        _ => {
            return Err(crate::error::ApiError::validation(
                "hrm.employee",
                vec!["Tax residency must be resident, nonresident, or exempt".into()],
            ));
        }
    };
    let raw_tax = match residency {
        "resident" => {
            let mut lower = Decimal::ZERO;
            let mut tax = Decimal::ZERO;
            for band in &policy.resident_brackets {
                let upper = band.upper.unwrap_or(taxable_income);
                let taxable_in_band = taxable_income
                    .min(upper)
                    .checked_sub(lower)
                    .ok_or_else(|| {
                        tax_policy_error("Tax bracket calculation exceeds the supported range")
                    })?
                    .max(Decimal::ZERO);
                let band_tax = taxable_in_band
                    .checked_mul(band.rate)
                    .and_then(|amount| amount.checked_div(Decimal::ONE_HUNDRED))
                    .ok_or_else(|| {
                        tax_policy_error("Tax bracket amount exceeds the supported range")
                    })?;
                tax = tax
                    .checked_add(band_tax)
                    .ok_or_else(|| tax_policy_error("Tax total exceeds the supported range"))?;
                if taxable_income <= upper {
                    break;
                }
                lower = upper;
            }
            tax
        }
        "nonresident" => taxable_income
            .checked_mul(policy.nonresident_rate)
            .and_then(|amount| amount.checked_div(Decimal::ONE_HUNDRED))
            .ok_or_else(|| tax_policy_error("Nonresident tax exceeds the supported range"))?,
        _ => Decimal::ZERO,
    };
    if policy.rounding_unit <= Decimal::ZERO {
        return Err(tax_policy_error("Tax rounding unit must be positive"));
    }
    let income_tax = raw_tax
        .checked_div(policy.rounding_unit)
        .map(|amount| amount.round_dp_with_strategy(0, RoundingStrategy::MidpointAwayFromZero))
        .and_then(|amount| amount.checked_mul(policy.rounding_unit))
        .map(money::round_money)
        .ok_or_else(|| {
            tax_policy_error("Calculated income tax exceeds the supported amount range")
        })?;
    Ok((taxable_income, income_tax))
}
