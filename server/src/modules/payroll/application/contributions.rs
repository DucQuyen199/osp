//! Effective-dated payroll contribution policies with component-level caps.
use crate::{
    db::Tx,
    error::{ApiError, R},
    kernel::{Actor, Kernel, Opts, Tenant},
    money,
};
use chrono::{Days, NaiveDate};
use rust_decimal::Decimal;
use serde_json::{Map, Value, json};
use uuid::Uuid;

#[derive(Clone)]
struct ContributionComponent {
    code: String,
    name: String,
    basis: String,
    monthly_base_floor: Option<Decimal>,
    monthly_base_cap: Option<Decimal>,
    employee_rate: Decimal,
    employer_rate: Decimal,
    employee_deductible_for_tax: bool,
}

#[derive(Clone)]
pub(in crate::modules::payroll) struct ContributionPolicy {
    pub id: Uuid,
    components: Vec<ContributionComponent>,
}

pub(in crate::modules::payroll) struct ContributionCalculation {
    pub contribution_base: Decimal,
    pub employee_amount: Decimal,
    pub employer_amount: Decimal,
    pub deductible_employee_amount: Decimal,
    pub breakdown: Value,
}

impl Kernel {
    pub(crate) async fn seed_default_vietnam_2026_contribution_policies(
        &self,
        tx: &Tx<'_>,
        tenant: &Tenant,
    ) -> R<usize> {
        let entity = self.ent(tenant, "payroll.contribution_policy")?;
        let liability_account = tx
            .query_opt(
                "SELECT id FROM accounting__account WHERE tenant_id = $1 AND code = '3383' AND kind = 'liability' ORDER BY created_at LIMIT 1 FOR SHARE",
                &[&tenant.id],
            )
            .await?
            .map(|row| row.get::<_, Uuid>(0));
        let expense_account = tx
            .query_opt(
                "SELECT id FROM accounting__account WHERE tenant_id = $1 AND code = '642' AND kind = 'expense' ORDER BY created_at LIMIT 1 FOR SHARE",
                &[&tenant.id],
            )
            .await?
            .map(|row| row.get::<_, Uuid>(0));
        let (Some(liability_account), Some(expense_account)) = (liability_account, expense_account)
        else {
            return Ok(0);
        };
        tx.query_opt(
            "SELECT pg_advisory_xact_lock(hashtextextended($1, 0))",
            &[&format!("payroll-policy-calendar:{}", tenant.id)],
        )
        .await?;
        let regions = [
            ("I", 5_310_000_i64),
            ("II", 4_730_000_i64),
            ("III", 4_140_000_i64),
            ("IV", 3_700_000_i64),
        ];
        let existing_policies = tx
            .query(
                "SELECT region, effective_from, effective_to FROM payroll__contribution_policy WHERE tenant_id = $1 AND status = 'approved' AND effective_from <= DATE '2026-12-31' AND COALESCE(effective_to, '9999-12-31'::date) >= DATE '2026-01-01' FOR SHARE",
                &[&tenant.id],
            )
            .await?
            .into_iter()
            .map(|row| {
                (
                    row.get::<_, Option<String>>(0),
                    row.get::<_, NaiveDate>(1),
                    row.get::<_, Option<NaiveDate>>(2),
                )
            })
            .collect::<Vec<_>>();
        let mut installed = 0;
        for (region, regional_minimum) in regions {
            let mut segments = Vec::<(NaiveDate, NaiveDate, i64, i64)>::new();
            for month in 1..=12 {
                let start = NaiveDate::from_ymd_opt(2026, month, 1)
                    .ok_or_else(|| ApiError::internal("Invalid contribution policy date"))?;
                let (next_year, next_month) = if month == 12 {
                    (2027, 1)
                } else {
                    (2026, month + 1)
                };
                let end = NaiveDate::from_ymd_opt(next_year, next_month, 1)
                    .and_then(|date| date.checked_sub_days(Days::new(1)))
                    .ok_or_else(|| ApiError::internal("Invalid contribution policy date"))?;
                let social_health_cap = if month <= 6 {
                    46_800_000_i64
                } else {
                    50_600_000_i64
                };
                let social_health_floor = if month <= 6 {
                    2_340_000_i64
                } else {
                    2_530_000_i64
                };
                let existing =
                    existing_policies
                        .iter()
                        .any(|(policy_region, policy_start, policy_end)| {
                            policy_region.as_deref().is_none_or(|value| value == region)
                                && *policy_start <= end
                                && policy_end.is_none_or(|policy_end| policy_end >= start)
                        });
                if existing {
                    continue;
                }
                if let Some((_, previous_end, previous_cap, previous_floor)) = segments.last_mut()
                    && *previous_cap == social_health_cap
                    && *previous_floor == social_health_floor
                    && previous_end.checked_add_days(Days::new(1)) == Some(start)
                {
                    *previous_end = end;
                } else {
                    segments.push((start, end, social_health_cap, social_health_floor));
                }
            }
            for (start, end, social_health_cap, social_health_floor) in segments {
                let unemployment_cap = regional_minimum * 20;
                let components = json!([
                    {
                        "code": "social_insurance",
                        "name": "Bảo hiểm xã hội",
                        "basis": "salary",
                        "monthly_base_floor": social_health_floor,
                        "monthly_base_cap": social_health_cap,
                        "employee_rate": 8,
                        "employer_rate": 17.5,
                        "employee_deductible_for_tax": true
                    },
                    {
                        "code": "health_insurance",
                        "name": "Bảo hiểm y tế",
                        "basis": "salary",
                        "monthly_base_floor": social_health_floor,
                        "monthly_base_cap": social_health_cap,
                        "employee_rate": 1.5,
                        "employer_rate": 3,
                        "employee_deductible_for_tax": true
                    },
                    {
                        "code": "unemployment_insurance",
                        "name": "Bảo hiểm thất nghiệp",
                        "basis": "salary",
                        "monthly_base_floor": regional_minimum,
                        "monthly_base_cap": unemployment_cap,
                        "employee_rate": 1,
                        "employer_rate": 1,
                        "employee_deductible_for_tax": true
                    }
                ]);
                let data = json!({
                    "name": format!("Việt Nam — BHXH, BHYT, BHTN vùng {region} ({}–{})", start.format("%Y-%m"), end.format("%Y-%m")),
                    "legal_basis": "Luật BHXH 41/2024/QH15; Luật BHYT 51/2024/QH15; Luật Việc làm 74/2025/QH15; Nghị định 293/2025/NĐ-CP; Nghị định 374/2025/NĐ-CP",
                    "source_url": "https://baohiemxahoi.gov.vn/tintuc/Pages/chinh-sach-ho-tro-nguoi-lao-dong-tu-quy-bhtn.aspx?CateID=0&ItemID=24900; https://baohiemxahoi.gov.vn/tintuc/Pages/cai-cach-chinh-sach-bhxh.aspx?CateID=0&ItemID=26780&OtItem=date; https://baohiemxahoi.gov.vn/tintuc/Pages/linh-vuc-bao-hiem-xa-hoi.aspx?CateID=168&ItemID=25381; https://baohiemxahoi.gov.vn/tintuc/Pages/hoat-dong-bhxh-viet-nam.aspx?CateID=0&ItemID=25520&OtItem=date; https://xaydungchinhsach.chinhphu.vn/nghi-dinh-so-293-2025-nd-cp-quy-dinh-muc-luong-toi-thieu-doi-voi-nguoi-lao-dong-lam-viec-theo-hop-dong-lao-dong-119251110172808433.htm; https://vanban.chinhphu.vn/?classid=1&docid=216493&pageid=27160&typegroupid=4",
                    "region": region,
                    "effective_from": start.to_string(),
                    "effective_to": end.to_string(),
                    "basis": "salary",
                    "monthly_base_cap": social_health_cap,
                    "employee_rate": 10.5,
                    "employer_rate": 21.5,
                    "employee_deductible_for_tax": true,
                    "components": components,
                    "liability_account": liability_account.to_string(),
                    "employer_expense_account": expense_account.to_string()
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
                    .ok_or_else(|| ApiError::internal("Seeded contribution policy has no id"))?;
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
                installed += 1;
            }
        }
        Ok(installed)
    }
}

pub(in crate::modules::payroll) async fn load_contribution_policy(
    tx: &Tx<'_>,
    tenant: &Tenant,
    as_of: chrono::NaiveDate,
    region: Option<&str>,
) -> R<Option<ContributionPolicy>> {
    let region_value = region.unwrap_or_default().to_owned();
    let Some(row) = tx
        .query_opt(
            "SELECT id, basis, monthly_base_cap::text, employee_rate::text, employer_rate::text, COALESCE(employee_deductible_for_tax, false), components, region FROM payroll__contribution_policy WHERE tenant_id = $1 AND status = 'approved' AND effective_from <= $2 AND (effective_to IS NULL OR effective_to >= $2) AND (region IS NULL OR region = $3) ORDER BY (region = $3) DESC NULLS LAST, effective_from DESC, created_at DESC LIMIT 1 FOR SHARE",
            &[&tenant.id, &as_of, &region_value],
        )
        .await?
    else {
        return Ok(None);
    };
    let basis: String = row.get(1);
    let employee_rate = parse_rate(row.get(3), "employee rate")?;
    let employer_rate = parse_rate(row.get(4), "employer rate")?;
    let employee_deductible_for_tax: bool = row.get(5);
    let component_value: Option<Value> = row.get(6);
    let components = match component_value.and_then(|value| value.as_array().cloned()) {
        Some(values) if !values.is_empty() => values
            .iter()
            .map(|value| parse_component(value, &basis, employee_deductible_for_tax))
            .collect::<R<Vec<_>>>()?,
        _ => vec![ContributionComponent {
            code: "legacy".into(),
            name: "Khoản đóng theo chính sách cũ".into(),
            basis: basis.clone(),
            monthly_base_floor: None,
            monthly_base_cap: parse_cap(row.get(2))?,
            employee_rate,
            employer_rate,
            employee_deductible_for_tax,
        }],
    };
    let policy_region: Option<String> = row.get(7);
    if policy_region
        .as_deref()
        .is_some_and(|selected| Some(selected) != region)
    {
        return Err(crate::error::ApiError::validation(
            "payroll.contribution_policy",
            vec!["Selected contribution policy does not match the employee region".into()],
        ));
    }
    let policy = ContributionPolicy {
        id: row.get(0),
        components,
    };
    validate_contribution_policy_values(&policy)?;
    Ok(Some(policy))
}

pub(in crate::modules::payroll) fn calculate_contributions(
    policy: &ContributionPolicy,
    exempt: bool,
    unemployment_insurance_exempt: bool,
    salary_basis: Decimal,
    gross: Decimal,
) -> R<ContributionCalculation> {
    validate_contribution_policy_values(policy)?;
    if salary_basis < Decimal::ZERO || gross < Decimal::ZERO {
        return Err(crate::error::ApiError::validation(
            "payroll.payslip",
            vec!["Contribution salary and gross bases must be non-negative".into()],
        ));
    }
    let mut summary_base = Decimal::ZERO;
    let mut employee_total = Decimal::ZERO;
    let mut employer_total = Decimal::ZERO;
    let mut deductible_employee_total = Decimal::ZERO;
    let mut breakdown = Vec::with_capacity(policy.components.len());
    for component in &policy.components {
        let applied = !exempt
            && !(component.code == "unemployment_insurance" && unemployment_insurance_exempt);
        let raw_base = if component.basis == "salary" {
            salary_basis
        } else {
            gross
        };
        let base = if applied {
            let capped = component
                .monthly_base_cap
                .map_or(raw_base, |cap| raw_base.min(cap));
            component
                .monthly_base_floor
                .map_or(capped, |floor| capped.max(floor))
        } else {
            Decimal::ZERO
        };
        let employee_amount = contribution_amount(base, component.employee_rate)?;
        let employer_amount = contribution_amount(base, component.employer_rate)?;
        employee_total = checked_add(employee_total, employee_amount)?;
        employer_total = checked_add(employer_total, employer_amount)?;
        if component.employee_deductible_for_tax {
            deductible_employee_total = checked_add(deductible_employee_total, employee_amount)?;
        }
        summary_base = summary_base.max(base);
        breakdown.push(json!({
            "code": component.code,
            "name": component.name,
            "basis": component.basis,
            "monthly_base_floor": decimal_option_json(component.monthly_base_floor)?,
            "monthly_base_cap": decimal_option_json(component.monthly_base_cap)?,
            "contribution_base": decimal_json(base)?,
            "employee_rate": decimal_json(component.employee_rate)?,
            "employer_rate": decimal_json(component.employer_rate)?,
            "employee_contribution": decimal_json(employee_amount)?,
            "employer_contribution": decimal_json(employer_amount)?,
            "employee_deductible_for_tax": component.employee_deductible_for_tax,
            "applied": applied,
        }));
    }
    Ok(ContributionCalculation {
        contribution_base: money::round_money(summary_base),
        employee_amount: money::round_money(employee_total),
        employer_amount: money::round_money(employer_total),
        deductible_employee_amount: money::round_money(deductible_employee_total),
        breakdown: Value::Array(breakdown),
    })
}

fn parse_component(
    value: &Value,
    default_basis: &str,
    default_deductible: bool,
) -> R<ContributionComponent> {
    let invalid = || {
        crate::error::ApiError::validation(
            "payroll.contribution_policy",
            vec!["Approved contribution policy contains an invalid component".into()],
        )
    };
    let code = value
        .get("code")
        .and_then(Value::as_str)
        .ok_or_else(invalid)?;
    if !matches!(
        code,
        "social_insurance" | "health_insurance" | "unemployment_insurance"
    ) {
        return Err(invalid());
    }
    let basis = value
        .get("basis")
        .and_then(Value::as_str)
        .unwrap_or(default_basis)
        .to_owned();
    let monthly_base_floor = match value.get("monthly_base_floor") {
        None | Some(Value::Null) => None,
        Some(raw) => Some(money::decimal(raw).ok_or_else(invalid)?),
    };
    let monthly_base_cap = match value.get("monthly_base_cap") {
        None | Some(Value::Null) => None,
        Some(raw) => Some(money::decimal(raw).ok_or_else(invalid)?),
    };
    let employee_rate = value
        .get("employee_rate")
        .and_then(money::decimal)
        .ok_or_else(invalid)?;
    let employer_rate = value
        .get("employer_rate")
        .and_then(money::decimal)
        .ok_or_else(invalid)?;
    Ok(ContributionComponent {
        code: code.to_owned(),
        name: value
            .get("name")
            .and_then(Value::as_str)
            .unwrap_or(code)
            .to_owned(),
        basis,
        monthly_base_floor,
        monthly_base_cap,
        employee_rate,
        employer_rate,
        employee_deductible_for_tax: value
            .get("employee_deductible_for_tax")
            .and_then(Value::as_bool)
            .unwrap_or(default_deductible),
    })
}

fn validate_contribution_policy_values(policy: &ContributionPolicy) -> R<()> {
    let mut seen = std::collections::HashSet::new();
    if policy.components.is_empty()
        || policy.components.iter().any(|component| {
            !matches!(component.basis.as_str(), "salary" | "gross")
                || !(Decimal::ZERO..=Decimal::ONE_HUNDRED).contains(&component.employee_rate)
                || !(Decimal::ZERO..=Decimal::ONE_HUNDRED).contains(&component.employer_rate)
                || component
                    .monthly_base_floor
                    .is_some_and(|floor| floor <= Decimal::ZERO)
                || component
                    .monthly_base_cap
                    .is_some_and(|cap| cap <= Decimal::ZERO)
                || component
                    .monthly_base_floor
                    .zip(component.monthly_base_cap)
                    .is_some_and(|(floor, cap)| floor > cap)
                || !seen.insert(component.code.as_str())
        })
    {
        return Err(crate::error::ApiError::validation(
            "payroll.contribution_policy",
            vec!["Approved contribution policy contains invalid or duplicate components".into()],
        ));
    }
    Ok(())
}

pub(in crate::modules::payroll) fn validate_contribution_components(
    value: &Value,
    default_basis: &str,
    default_deductible: bool,
) -> R<()> {
    let Some(values) = value.as_array() else {
        return Err(crate::error::ApiError::validation(
            "payroll.contribution_policy",
            vec!["Contribution components must be a JSON array".into()],
        ));
    };
    if values.is_empty() {
        return Ok(());
    }
    let components = values
        .iter()
        .map(|value| parse_component(value, default_basis, default_deductible))
        .collect::<R<Vec<_>>>()?;
    validate_contribution_policy_values(&ContributionPolicy {
        id: Uuid::nil(),
        components,
    })
}

fn parse_rate(raw: String, field: &str) -> R<Decimal> {
    money::decimal_str(&raw).ok_or_else(|| {
        crate::error::ApiError::validation(
            "payroll.contribution_policy",
            vec![format!(
                "Approved contribution policy contains an invalid {field}"
            )],
        )
    })
}

fn parse_cap(raw: Option<String>) -> R<Option<Decimal>> {
    raw.map(|value| {
        money::decimal_str(&value).ok_or_else(|| {
            crate::error::ApiError::validation(
                "payroll.contribution_policy",
                vec!["Approved contribution policy contains an invalid base cap".into()],
            )
        })
    })
    .transpose()
}

fn contribution_amount(base: Decimal, rate: Decimal) -> R<Decimal> {
    base.checked_mul(rate)
        .and_then(|amount| amount.checked_div(Decimal::ONE_HUNDRED))
        .map(money::round_money)
        .ok_or_else(contribution_overflow)
}

fn checked_add(left: Decimal, right: Decimal) -> R<Decimal> {
    left.checked_add(right)
        .map(money::round_money)
        .ok_or_else(contribution_overflow)
}

fn decimal_json(value: Decimal) -> R<Value> {
    money::json_number(value).ok_or_else(contribution_overflow)
}

fn decimal_option_json(value: Option<Decimal>) -> R<Value> {
    value
        .map(decimal_json)
        .transpose()
        .map(|value| value.unwrap_or(Value::Null))
}

fn contribution_overflow() -> crate::error::ApiError {
    crate::error::ApiError::validation(
        "payroll.payslip",
        vec!["Calculated payroll contribution exceeds the supported amount range".into()],
    )
}
