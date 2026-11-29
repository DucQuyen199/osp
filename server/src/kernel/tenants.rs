//! Doanh nghiệp (tenant): tạo theo gói ngành, bật/tắt module, trường mở rộng, cài đặt, xóa.
use super::{Actor, Kernel, Tenant, base_roles};
use crate::db::Tx;
use crate::defs::{FieldDef, parse_field};
use crate::error::{ApiError, R};
use serde_json::{Value, json};
use std::collections::{BTreeMap, HashSet};
use std::sync::Arc;
use uuid::Uuid;

const VERTICAL_BI_DASHBOARD_VERSION: i64 = 3;

pub struct AdminInput {
    pub name: Option<String>,
    pub email: Option<String>,
    pub password: Option<String>,
}

pub struct CreateTenant {
    pub name: String,
    pub vertical: Option<String>,
    pub accounting_standard: Option<String>,
    pub modules: Vec<String>,
    pub admin: Option<AdminInput>,
    pub require_email_verification: bool,
}

impl Kernel {
    pub async fn create_tenant(
        &self,
        input: CreateTenant,
    ) -> R<(Arc<Tenant>, String, Vec<String>)> {
        let mut warnings = Vec::new();
        let vertical = match &input.vertical {
            Some(v) => Some(self.verticals.get(v).cloned().ok_or_else(|| {
                ApiError::new(
                    404,
                    "VERTICAL_NOT_FOUND",
                    format!("Không có gói ngành \"{v}\""),
                )
            })?),
            None => None,
        };
        if let Some(p) = input.admin.as_ref().and_then(|a| a.password.as_deref()) {
            super::auth::check_password(p)?;
        }

        let required_modules = if let Some(vertical) = &vertical {
            let missing = vertical
                .modules
                .iter()
                .filter(|id| !self.reg.modules.contains_key(*id))
                .cloned()
                .collect::<Vec<_>>();
            if !missing.is_empty() {
                return Err(ApiError::new(
                    503,
                    "VERTICAL_PACKAGE_INCOMPLETE",
                    format!(
                        "Gói ngành \"{}\" chưa sẵn sàng: thiếu module {}",
                        vertical.name,
                        missing.join(", ")
                    ),
                )
                .with_details(json!({ "vertical": vertical.id, "missingModules": missing })));
            }

            let required = self.reg.closure(&vertical.modules).map_err(|error| {
                ApiError::new(
                    503,
                    "VERTICAL_PACKAGE_INCOMPLETE",
                    format!(
                        "Không thể cài đầy đủ gói ngành \"{}\": {error}",
                        vertical.name
                    ),
                )
                .with_details(json!({ "vertical": vertical.id }))
            })?;

            for qname in vertical
                .setup_entities
                .iter()
                .chain(vertical.summary_entities.iter())
                .chain(vertical.custom_fields.keys())
            {
                let entity = self.reg.entity(qname).ok_or_else(|| {
                    ApiError::new(
                        503,
                        "VERTICAL_PACKAGE_INCOMPLETE",
                        format!(
                            "Gói ngành \"{}\" tham chiếu dữ liệu chưa được cài: {qname}",
                            vertical.name
                        ),
                    )
                    .with_details(json!({ "vertical": vertical.id, "entity": qname }))
                })?;
                if !required.contains(&entity.module) {
                    return Err(ApiError::new(
                        503,
                        "VERTICAL_PACKAGE_INCOMPLETE",
                        format!(
                            "Gói ngành \"{}\" chưa bật module \"{}\" cho {qname}",
                            vertical.name, entity.module
                        ),
                    )
                    .with_details(json!({
                        "vertical": vertical.id,
                        "entity": qname,
                        "missingModule": entity.module
                    })));
                }
            }
            required
        } else {
            Vec::new()
        };

        let mut wanted = required_modules;
        for id in &input.modules {
            if self.reg.modules.contains_key(id) {
                wanted.push(id.clone());
            } else {
                warnings.push(format!(
                    "Module \"{id}\" chưa được cài trong hệ thống này, bỏ qua"
                ));
            }
        }
        let modules = self
            .reg
            .closure(&wanted)
            .map_err(|e| ApiError::new(404, "MODULE_NOT_FOUND", e))?;

        let mut roles = base_roles();
        if let Some(v) = &vertical {
            roles.extend(v.roles.clone());
        }
        let mut extensions: BTreeMap<String, Vec<FieldDef>> = BTreeMap::new();
        if let Some(v) = &vertical {
            for (q, fields) in &v.custom_fields {
                let enabled = self
                    .reg
                    .entity(q)
                    .is_some_and(|d| modules.contains(&d.module));
                if !enabled {
                    return Err(ApiError::new(
                        503,
                        "VERTICAL_PACKAGE_INCOMPLETE",
                        format!(
                            "Gói ngành \"{}\" không thể cài trường mở rộng cho {q}",
                            v.name
                        ),
                    )
                    .with_details(json!({ "vertical": v.id, "entity": q })));
                }
                extensions.insert(q.clone(), fields.clone());
            }
        }
        let accounting_standard = input.accounting_standard.as_deref().unwrap_or("tt99_2025");
        if !self.accounting_chart_template_exists(accounting_standard) {
            return Err(ApiError::new(
                422,
                "CHART_TEMPLATE_NOT_FOUND",
                "Hãy chọn mẫu hệ thống tài khoản được hỗ trợ",
            ));
        }
        let id = format!("t_{}", &Uuid::new_v4().simple().to_string()[..8]);
        let mut settings = json!({ "allowNegativeStock": false, "inventoryCostMethod": "moving_average", "baseCurrency": "VND", "enforceBudgetControl": false, "businessTimezone": "Asia/Ho_Chi_Minh" });
        if let Some(settings) = settings.as_object_mut() {
            settings.insert("accountingStandard".into(), json!(accounting_standard));
        }
        let tenant = Tenant {
            id: id.clone(),
            name: input.name.clone(),
            vertical: vertical.as_ref().map(|v| v.id.clone()),
            plan_id: None,
            suspended: false,
            modules: modules.clone(),
            terminology: vertical
                .as_ref()
                .map(|v| v.terminology.clone())
                .unwrap_or_default(),
            settings,
            extensions,
            roles: roles.clone(),
            created_at: String::new(),
        };

        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, &id, true).await?;
        tx.execute(
            "INSERT INTO osp_tenants (id, name, vertical, modules, terminology, settings, extensions) VALUES ($1, $2, $3, $4, $5, $6, $7)",
            &[&id, &tenant.name, &tenant.vertical, &tenant.modules, &json!(tenant.terminology), &tenant.settings, &json!(tenant.extensions)],
        )
        .await?;
        for (rid, r) in &roles {
            tx.execute(
                "INSERT INTO osp_roles (tenant_id, id, name, permissions) VALUES ($1, $2, $3, $4)",
                &[&id, rid, &r.name, &r.permissions],
            )
            .await?;
        }
        let admin = input.admin.as_ref();
        if input.require_email_verification {
            let email = admin
                .and_then(|a| a.email.as_deref())
                .map(str::trim)
                .filter(|e| !e.is_empty());
            let password = admin.and_then(|a| a.password.as_deref());
            if email.is_none() || password.is_none() {
                return Err(ApiError::new(
                    422,
                    "SIGNUP_CREDENTIALS_REQUIRED",
                    "Tạo doanh nghiệp cần email và mật khẩu quản trị",
                ));
            }
            let origin = std::env::var("OSP_PUBLIC_URL").unwrap_or_default();
            let origin = origin.trim().trim_end_matches('/');
            let local_http = origin.starts_with("http://localhost")
                || origin.starts_with("http://127.0.0.1")
                || origin.starts_with("http://[::1]");
            if origin.is_empty() || (!origin.starts_with("https://") && !local_http) {
                return Err(ApiError::new(
                    503,
                    "EMAIL_VERIFICATION_UNAVAILABLE",
                    "Máy chủ chưa cấu hình OSP_PUBLIC_URL để xác minh email",
                ));
            }
        }
        let user = self
            .insert_user(
                &tx,
                &id,
                admin.and_then(|a| a.name.as_deref()).unwrap_or("Admin"),
                admin.and_then(|a| a.email.as_deref()),
                admin.and_then(|a| a.password.as_deref()),
                &["admin".to_string()],
                &roles,
            )
            .await?;
        if input.require_email_verification {
            tx.execute(
                "UPDATE osp_users SET email_verified = false WHERE tenant_id = $1 AND id = $2",
                &[&id, &user.id],
            )
            .await?;
            let (token, _, _) = self
                .insert_token(
                    &tx,
                    &id,
                    &user.id,
                    "verify_email",
                    Some("email verification"),
                    Some(std::time::Duration::from_secs(24 * 60 * 60)),
                    None,
                )
                .await?;
            let recipient = user.email.as_deref().unwrap_or_default();
            let origin = std::env::var("OSP_PUBLIC_URL").unwrap_or_default();
            let verify_url = format!(
                "{}/#/verify-email/{}",
                origin.trim().trim_end_matches('/'),
                token
            );
            let subject = "Xác minh email OSP Suite";
            let body = format!(
                "Xác minh địa chỉ email để kích hoạt tài khoản quản trị (liên kết có hiệu lực 24 giờ):\n\n{verify_url}\n\nNếu bạn không tạo tài khoản này, hãy bỏ qua email."
            );
            tx.execute("INSERT INTO osp_auth_mail_outbox (id, tenant_id, user_id, recipient, subject, body) VALUES ($1, $2, $3, $4, $5, $6)", &[&Uuid::new_v4(), &id, &user.id, &recipient, &subject, &body]).await?;
        }
        let has_pw = admin.is_some_and(|a| a.password.is_some());
        let (token, _, _) = if has_pw {
            self.insert_token(
                &tx,
                &id,
                &user.id,
                "session",
                Some("bootstrap"),
                Some(self.cfg.session_ttl),
                None,
            )
            .await?
        } else {
            self.insert_token(&tx, &id, &user.id, "api", Some("bootstrap"), None, None)
                .await?
        };

        // Seed của module (theo thứ tự phụ thuộc) và của gói ngành
        for mid in &modules {
            let seeds = &self.reg.modules[mid].seeds;
            if !seeds.is_empty() {
                self.apply_seeds(&tx, &tenant, mid, seeds).await?;
            }
        }
        if modules.iter().any(|module| module == "accounting") {
            self.seed_accounting_chart_template(&tx, &tenant, accounting_standard)
                .await?;
        }
        if tenant.has_module("payroll") && tenant.has_module("accounting") {
            self.seed_default_vietnam_2026_tax_policy(&tx, &tenant)
                .await?;
            self.seed_default_vietnam_2026_contribution_policies(&tx, &tenant)
                .await?;
        }
        if let Some(v) = &vertical {
            self.apply_seeds(&tx, &tenant, &v.id, &v.seeds).await?;
            if modules.contains(&"bi".to_string()) {
                if let Some(dashboard_id) = self.seed_vertical_bi(&tx, &tenant, v).await? {
                    let mut settings = tenant.settings.clone();
                    if let Some(settings) = settings.as_object_mut() {
                        settings.insert("industryDashboardId".into(), json!(dashboard_id));
                        settings.insert(
                            "industryDashboardVersion".into(),
                            json!(VERTICAL_BI_DASHBOARD_VERSION),
                        );
                    }
                    tx.execute(
                        "UPDATE osp_tenants SET settings = $2 WHERE id = $1",
                        &[&id, &settings],
                    )
                    .await?;
                }
            }
        }
        self.audit_raw(
            &tx,
            &id,
            &user.id,
            "tenant.create",
            Some(&id),
            vertical.as_ref().map(|v| v.id.clone()),
        )
        .await?;
        tx.commit().await?;
        let t = self.tenant(&id).await?;
        Ok((t, token, warnings))
    }

    async fn seed_vertical_bi(
        &self,
        tx: &Tx<'_>,
        tenant: &Tenant,
        vertical: &crate::defs::Vertical,
    ) -> R<Option<String>> {
        let Some(definition) = vertical.default_bi.as_ref() else {
            return Ok(None);
        };
        let source = self.ent(tenant, &definition.source)?;
        let Some(status_field) = source.state_field() else {
            return Err(ApiError::new(
                500,
                "INVALID_VERTICAL_BI",
                format!(
                    "{} must have a workflow status for its starter dashboard",
                    definition.source
                ),
            ));
        };
        if !source.is_typed(status_field) {
            return Err(ApiError::new(
                500,
                "INVALID_VERTICAL_BI",
                format!("{} has no typed workflow status field", definition.source),
            ));
        }

        let report_entity = self.ent(tenant, "bi.report")?;
        let kpi_entity = self.ent(tenant, "bi.kpi")?;
        let dashboard_entity = self.ent(tenant, "bi.dashboard")?;
        let kpi_report = self
            .create_in(
                tx,
                &Actor::System,
                tenant,
                &report_entity,
                json!({
                    "name": format!("{} · Tổng số", definition.label),
                    "query": {
                        "source": definition.source,
                        "aggregate": { "operation": "count" },
                        "limit": 1
                    }
                })
                .as_object()
                .cloned()
                .unwrap_or_default(),
                &super::Opts::silent_top(),
            )
            .await?;
        let kpi = self
            .create_in(
                tx,
                &Actor::System,
                tenant,
                &kpi_entity,
                json!({
                "name": format!("Số {} ghi nhận", definition.label),
                    "report": kpi_report.get("id").and_then(Value::as_str).unwrap_or_default()
                })
                .as_object()
                .cloned()
                .unwrap_or_default(),
                &super::Opts::silent_top(),
            )
            .await?;
        let status_report = self
            .create_in(
                tx,
                &Actor::System,
                tenant,
                &report_entity,
                json!({
                    "name": format!("{} · Theo trạng thái", definition.label),
                    "query": {
                        "source": definition.source,
                        "aggregate": { "operation": "count" },
                        "group_by": status_field,
                        "sort": "group",
                        "direction": "asc",
                        "limit": 100
                    }
                })
                .as_object()
                .cloned()
                .unwrap_or_default(),
                &super::Opts::silent_top(),
            )
            .await?;
        let mut widgets = vec![
            json!({ "type": "kpi", "kpi": kpi.get("id").and_then(Value::as_str).unwrap_or_default() }),
            json!({ "type": "bar", "report": status_report.get("id").and_then(Value::as_str).unwrap_or_default() }),
        ];
        for metric in &definition.metrics {
            let metric_report = self
                .create_in(
                    tx,
                    &Actor::System,
                    tenant,
                    &report_entity,
                    json!({
                        "name": format!("{} · Nguồn KPI", metric.name),
                        "query": {
                            "source": metric.source,
                            "aggregate": { "operation": metric.operation, "field": metric.field },
                            "filters": metric.filters,
                            "limit": 1
                        }
                    })
                    .as_object()
                    .cloned()
                    .unwrap_or_default(),
                    &super::Opts::silent_top(),
                )
                .await?;
            let metric_kpi = self
                .create_in(
                    tx,
                    &Actor::System,
                    tenant,
                    &kpi_entity,
                    json!({
                        "name": metric.name,
                        "report": metric_report.get("id").and_then(Value::as_str).unwrap_or_default()
                    })
                    .as_object()
                    .cloned()
                    .unwrap_or_default(),
                    &super::Opts::silent_top(),
                )
                .await?;
            widgets.push(json!({
                "type": "kpi",
                "kpi": metric_kpi.get("id").and_then(Value::as_str).unwrap_or_default()
            }));
        }
        let dashboard = self
            .create_in(
                tx,
                &Actor::System,
                tenant,
                &dashboard_entity,
                json!({
                    "name": definition.dashboard_name,
                    "widgets": widgets
                })
                .as_object()
                .cloned()
                .unwrap_or_default(),
                &super::Opts::silent_top(),
            )
            .await?;
        Ok(dashboard
            .get("id")
            .and_then(Value::as_str)
            .map(str::to_owned))
    }

    pub async fn ensure_default_inventory_warehouses(&self) -> R<usize> {
        if !self.reg.modules.contains_key("inventory") {
            return Ok(0);
        }
        let candidates = {
            let conn = self.pool.get().await?;
            conn.query(
                "SELECT t.id FROM osp_tenants t WHERE 'inventory' = ANY(t.modules) \
                 AND NOT EXISTS (SELECT 1 FROM inventory__warehouse w WHERE w.tenant_id = t.id) \
                 ORDER BY t.created_at",
                &[],
            )
            .await?
            .into_iter()
            .map(|row| row.get::<_, String>(0))
            .collect::<Vec<_>>()
        };
        let mut installed = 0;
        for tenant_id in candidates {
            match self.ensure_default_inventory_warehouse(&tenant_id).await {
                Ok(true) => installed += 1,
                Ok(false) => {}
                Err(error) => tracing::warn!(
                    tenant = %tenant_id,
                    error = %error,
                    "Could not install the default inventory warehouse"
                ),
            }
        }
        Ok(installed)
    }

    /// Backfill standard Vietnam VAT codes, declaration categories, and validity dates.
    /// Existing document lines keep their stored tax snapshots; this only makes future
    /// transactions use dated tax codes and gives existing tenants the missing 5% rate.
    pub async fn ensure_default_vietnam_vat_codes(&self) -> R<usize> {
        if !self.reg.modules.contains_key("master-data") {
            return Ok(0);
        }
        let candidates = {
            let conn = self.pool.get().await?;
            conn.query(
                "SELECT t.id FROM osp_tenants t WHERE 'master-data' = ANY(t.modules) \
                 AND (NOT EXISTS (SELECT 1 FROM master_data__tax x WHERE x.tenant_id = t.id AND lower(x.name) = 'vat 5%') \
                   OR EXISTS (SELECT 1 FROM master_data__tax x WHERE x.tenant_id = t.id AND lower(x.name) = 'vat 8%' AND x.rate::numeric = 8 AND x.valid_from IS NULL AND x.valid_until IS NULL) \
                   OR EXISTS (SELECT 1 FROM master_data__tax x WHERE x.tenant_id = t.id AND lower(x.name) IN ('vat 0%', 'vat 5%', 'vat 8%', 'vat 10%') AND x.rate::numeric IN (0, 5, 8, 10) AND x.vat_return_category IS NULL)) \
                 ORDER BY t.created_at",
                &[],
            )
            .await?
            .into_iter()
            .map(|row| row.get::<_, String>(0))
            .collect::<Vec<_>>()
        };
        let mut updated = 0;
        for tenant_id in candidates {
            match self
                .ensure_default_vietnam_vat_codes_for_tenant(&tenant_id)
                .await
            {
                Ok(true) => updated += 1,
                Ok(false) => {}
                Err(error) => tracing::warn!(
                    tenant = %tenant_id,
                    error = %error,
                    "Could not install default Vietnam VAT codes"
                ),
            }
        }
        Ok(updated)
    }

    async fn ensure_default_vietnam_vat_codes_for_tenant(&self, tenant_id: &str) -> R<bool> {
        let tenant = self.tenant(tenant_id).await?;
        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, tenant_id, true).await?;
        let Some(row) = tx
            .query_opt(
                "SELECT modules FROM osp_tenants WHERE id = $1 FOR UPDATE",
                &[&tenant_id],
            )
            .await?
        else {
            tx.commit().await?;
            return Ok(false);
        };
        let modules: Vec<String> = row.get(0);
        if !modules.iter().any(|module| module == "master-data") {
            tx.commit().await?;
            return Ok(false);
        }

        let mut tenant = tenant.as_ref().clone();
        tenant.modules = modules;
        let tax = self.ent(&tenant, "master-data.tax")?;
        let mut changed = false;
        if tx
            .query_opt(
                "SELECT id FROM master_data__tax WHERE tenant_id = $1 AND lower(name) = 'vat 5%' LIMIT 1 FOR UPDATE",
                &[&tenant_id],
            )
            .await?
            .is_none()
        {
            self.create_in(
                &tx,
                &Actor::System,
                &tenant,
                &tax,
                json!({ "name": "VAT 5%", "rate": 5 })
                    .as_object()
                    .cloned()
                    .unwrap_or_default(),
                &super::Opts::silent_top(),
            )
            .await?;
            changed = true;
        }

        let legacy_rates = tx
            .query(
                "SELECT id::text FROM master_data__tax WHERE tenant_id = $1 AND lower(name) = 'vat 8%' \
                 AND rate::numeric = 8 AND valid_from IS NULL AND valid_until IS NULL FOR UPDATE",
                &[&tenant_id],
            )
            .await?;
        for row in legacy_rates {
            let id: String = row.get(0);
            self.update_in(
                &tx,
                &Actor::System,
                &tenant,
                &tax,
                &id,
                json!({
                    "valid_from": "2025-07-01",
                    "valid_until": "2026-12-31"
                })
                .as_object()
                .cloned()
                .unwrap_or_default(),
                &super::Opts::silent_top(),
            )
            .await?;
            changed = true;
        }
        let unclassified_defaults = tx
            .query(
                "SELECT id::text FROM master_data__tax WHERE tenant_id = $1 AND lower(name) IN ('vat 0%', 'vat 5%', 'vat 8%', 'vat 10%') AND rate::numeric IN (0, 5, 8, 10) AND vat_return_category IS NULL FOR UPDATE",
                &[&tenant_id],
            )
            .await?;
        for row in unclassified_defaults {
            let id: String = row.get(0);
            self.update_in(
                &tx,
                &Actor::System,
                &tenant,
                &tax,
                &id,
                json!({ "vat_return_category": "taxable" })
                    .as_object()
                    .cloned()
                    .unwrap_or_default(),
                &super::Opts::silent_top(),
            )
            .await?;
            changed = true;
        }
        tx.commit().await?;
        if changed {
            self.invalidate(tenant_id);
        }
        Ok(changed)
    }

    async fn ensure_default_inventory_warehouse(&self, tenant_id: &str) -> R<bool> {
        let tenant = self.tenant(tenant_id).await?;
        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, tenant_id, true).await?;
        let Some(row) = tx
            .query_opt(
                "SELECT modules FROM osp_tenants WHERE id = $1 FOR UPDATE",
                &[&tenant_id],
            )
            .await?
        else {
            tx.commit().await?;
            return Ok(false);
        };
        let modules: Vec<String> = row.get(0);
        if !modules.iter().any(|module| module == "inventory")
            || tx
                .query_opt(
                    "SELECT id FROM inventory__warehouse WHERE tenant_id = $1 LIMIT 1",
                    &[&tenant_id],
                )
                .await?
                .is_some()
        {
            tx.commit().await?;
            return Ok(false);
        }
        let mut tenant = tenant.as_ref().clone();
        tenant.modules = modules;
        let warehouse = self.ent(&tenant, "inventory.warehouse")?;
        self.create_in(
            &tx,
            &Actor::System,
            &tenant,
            &warehouse,
            json!({ "name": "Kho chính" })
                .as_object()
                .cloned()
                .unwrap_or_default(),
            &super::Opts::silent_top(),
        )
        .await?;
        tx.commit().await?;
        self.invalidate(tenant_id);
        Ok(true)
    }

    pub async fn ensure_default_vietnam_2026_tax_policies(&self) -> R<usize> {
        if !self.reg.modules.contains_key("payroll") || !self.reg.modules.contains_key("accounting")
        {
            return Ok(0);
        }
        let candidates = {
            let conn = self.pool.get().await?;
            conn.query(
                "SELECT t.id FROM osp_tenants t \
                 WHERE 'payroll' = ANY(t.modules) AND 'accounting' = ANY(t.modules) \
                 AND EXISTS (SELECT 1 FROM accounting__account a WHERE a.tenant_id = t.id AND a.code = '3335' AND a.kind = 'liability') \
                 AND NOT EXISTS (SELECT 1 FROM payroll__tax_policy p WHERE p.tenant_id = t.id AND p.effective_from <= DATE '2026-12-31' AND COALESCE(p.effective_to, DATE '9999-12-31') >= DATE '2026-01-01') \
                 ORDER BY t.created_at",
                &[],
            )
            .await?
            .into_iter()
            .map(|row| row.get::<_, String>(0))
            .collect::<Vec<_>>()
        };
        let mut installed = 0;
        for tenant_id in candidates {
            match self
                .ensure_default_vietnam_2026_tax_policy(&tenant_id)
                .await
            {
                Ok(true) => installed += 1,
                Ok(false) => {}
                Err(error) => tracing::warn!(
                    tenant = %tenant_id,
                    error = %error,
                    "Could not install the default Vietnam 2026 payroll tax policy"
                ),
            }
        }
        Ok(installed)
    }

    pub async fn ensure_default_vietnam_2026_contribution_policies(&self) -> R<usize> {
        if !self.reg.modules.contains_key("payroll") || !self.reg.modules.contains_key("accounting")
        {
            return Ok(0);
        }
        let candidates = {
            let conn = self.pool.get().await?;
            conn.query(
                "SELECT t.id FROM osp_tenants t \
                 WHERE 'payroll' = ANY(t.modules) AND 'accounting' = ANY(t.modules) \
                 AND EXISTS (SELECT 1 FROM accounting__account liability WHERE liability.tenant_id = t.id AND liability.code = '3383' AND liability.kind = 'liability') \
                 AND EXISTS (SELECT 1 FROM accounting__account expense WHERE expense.tenant_id = t.id AND expense.code = '642' AND expense.kind = 'expense') \
                 ORDER BY t.created_at",
                &[],
            )
            .await?
            .into_iter()
            .map(|row| row.get::<_, String>(0))
            .collect::<Vec<_>>()
        };
        let mut installed = 0;
        for tenant_id in candidates {
            match self
                .ensure_default_vietnam_2026_contribution_policy(&tenant_id)
                .await
            {
                Ok(count) => installed += count,
                Err(error) => tracing::warn!(
                    tenant = %tenant_id,
                    error = %error,
                    "Could not install default Vietnam 2026 payroll contribution policies"
                ),
            }
        }
        Ok(installed)
    }

    async fn ensure_default_vietnam_2026_contribution_policy(&self, tenant_id: &str) -> R<usize> {
        let tenant = self.tenant(tenant_id).await?;
        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, tenant_id, true).await?;
        let Some(row) = tx
            .query_opt(
                "SELECT modules FROM osp_tenants WHERE id = $1 FOR UPDATE",
                &[&tenant_id],
            )
            .await?
        else {
            tx.commit().await?;
            return Ok(0);
        };
        let modules: Vec<String> = row.get(0);
        if !modules.iter().any(|module| module == "payroll")
            || !modules.iter().any(|module| module == "accounting")
        {
            tx.commit().await?;
            return Ok(0);
        }
        let mut tenant = tenant.as_ref().clone();
        tenant.modules = modules;
        let seeded = self
            .seed_default_vietnam_2026_contribution_policies(&tx, &tenant)
            .await?;
        tx.commit().await?;
        if seeded > 0 {
            self.invalidate(tenant_id);
        }
        Ok(seeded)
    }

    async fn ensure_default_vietnam_2026_tax_policy(&self, tenant_id: &str) -> R<bool> {
        let tenant = self.tenant(tenant_id).await?;
        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, tenant_id, true).await?;
        let Some(row) = tx
            .query_opt(
                "SELECT modules FROM osp_tenants WHERE id = $1 FOR UPDATE",
                &[&tenant_id],
            )
            .await?
        else {
            tx.commit().await?;
            return Ok(false);
        };
        let modules: Vec<String> = row.get(0);
        if !modules.iter().any(|module| module == "payroll")
            || !modules.iter().any(|module| module == "accounting")
        {
            tx.commit().await?;
            return Ok(false);
        }
        let mut tenant = tenant.as_ref().clone();
        tenant.modules = modules;
        let seeded = self
            .seed_default_vietnam_2026_tax_policy(&tx, &tenant)
            .await?;
        tx.commit().await?;
        if seeded {
            self.invalidate(tenant_id);
        }
        Ok(seeded)
    }

    pub async fn ensure_vertical_bi_defaults(&self) -> R<usize> {
        let candidates = {
            let conn = self.pool.get().await?;
            conn.query(
                "SELECT id, vertical FROM osp_tenants WHERE vertical IS NOT NULL AND 'bi' = ANY(modules) ORDER BY created_at",
                &[],
            )
            .await?
            .into_iter()
            .filter_map(|row| {
                Some((row.get::<_, String>(0), row.get::<_, Option<String>>(1)?))
            })
            .collect::<Vec<_>>()
        };
        let mut installed = 0;
        for (tenant_id, vertical_id) in candidates {
            match self
                .ensure_vertical_bi_default(&tenant_id, &vertical_id)
                .await
            {
                Ok(true) => installed += 1,
                Ok(false) => {}
                Err(error) => tracing::warn!(
                    vertical = %vertical_id,
                    error = %error,
                    "Could not install the default industry dashboard"
                ),
            }
        }
        Ok(installed)
    }

    async fn ensure_vertical_bi_default(&self, tenant_id: &str, vertical_id: &str) -> R<bool> {
        let Some(vertical) = self.verticals.get(vertical_id) else {
            return Ok(false);
        };
        let Some(definition) = vertical.default_bi.as_ref() else {
            return Ok(false);
        };
        let tenant = self.tenant(tenant_id).await?;
        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, tenant_id, true).await?;
        let Some(row) = tx
            .query_opt(
                "SELECT vertical, modules, settings FROM osp_tenants WHERE id = $1 FOR UPDATE",
                &[&tenant_id],
            )
            .await?
        else {
            tx.commit().await?;
            return Ok(false);
        };
        let current_vertical: Option<String> = row.get(0);
        let modules: Vec<String> = row.get(1);
        let mut settings: Value = row.get(2);
        let source_module = definition
            .source
            .split_once('.')
            .map(|(module, _)| module)
            .unwrap_or_default();
        if current_vertical.as_deref() != Some(vertical_id)
            || !modules.iter().any(|module| module == "bi")
            || !modules.iter().any(|module| module == source_module)
        {
            tx.commit().await?;
            return Ok(false);
        }
        let dashboard_version = settings
            .get("industryDashboardVersion")
            .and_then(Value::as_i64)
            .unwrap_or_default();
        let current_dashboard_id =
            if let Some(current_id) = settings.get("industryDashboardId").and_then(Value::as_str) {
                if tx
                    .query_opt(
                        "SELECT id FROM bi__dashboard WHERE tenant_id = $1 AND id::text = $2",
                        &[&tenant_id, &current_id],
                    )
                    .await?
                    .is_some()
                {
                    Some(current_id.to_owned())
                } else {
                    None
                }
            } else {
                None
            };
        if current_dashboard_id.is_some() && dashboard_version >= VERTICAL_BI_DASHBOARD_VERSION {
            tx.commit().await?;
            return Ok(false);
        }

        let mut tenant = tenant.as_ref().clone();
        tenant.modules = modules;
        let existing_dashboard_id = if let Some(current_id) = current_dashboard_id {
            Some(current_id)
        } else if let Some(existing) = tx
            .query_opt(
                "SELECT id::text FROM bi__dashboard WHERE tenant_id = $1 AND lower(btrim(name)) = lower(btrim($2)) LIMIT 1",
                &[&tenant_id, &definition.dashboard_name],
            )
            .await?
        {
            Some(existing.get::<_, String>(0))
        } else {
            None
        };
        let dashboard_id = if let Some(existing_id) = existing_dashboard_id {
            if dashboard_version < VERTICAL_BI_DASHBOARD_VERSION {
                self.append_vertical_bi_metrics(&tx, &tenant, definition, &existing_id)
                    .await?;
            }
            existing_id
        } else {
            self.seed_vertical_bi(&tx, &tenant, vertical)
                .await?
                .ok_or_else(|| ApiError::internal("Default industry dashboard has no id"))?
        };
        let Some(settings) = settings.as_object_mut() else {
            return Err(ApiError::internal("Tenant settings must be a JSON object"));
        };
        settings.insert("industryDashboardId".into(), json!(dashboard_id));
        settings.insert(
            "industryDashboardVersion".into(),
            json!(VERTICAL_BI_DASHBOARD_VERSION),
        );
        tx.execute(
            "UPDATE osp_tenants SET settings = $2 WHERE id = $1",
            &[&tenant_id, &Value::Object(settings.clone())],
        )
        .await?;
        tx.commit().await?;
        self.invalidate(tenant_id);
        Ok(true)
    }

    async fn append_vertical_bi_metrics(
        &self,
        tx: &Tx<'_>,
        tenant: &Tenant,
        definition: &crate::defs::VerticalBiDef,
        dashboard_id: &str,
    ) -> R<()> {
        if definition.metrics.is_empty() {
            return Ok(());
        }
        let row = tx
            .query_opt(
                "SELECT widgets FROM bi__dashboard WHERE tenant_id = $1 AND id::text = $2",
                &[&tenant.id, &dashboard_id],
            )
            .await?
            .ok_or_else(|| {
                ApiError::not_found(format!("Không tìm thấy dashboard ngành {dashboard_id}"))
            })?;
        let widget_value: Value = row.get(0);
        let mut widgets = if widget_value.is_null() {
            Vec::new()
        } else {
            widget_value
                .as_array()
                .cloned()
                .ok_or_else(|| ApiError::internal("Dashboard widgets must be a JSON array"))?
        };
        let mut widget_kpis = widgets
            .iter()
            .filter_map(|widget| widget.get("kpi").and_then(Value::as_str))
            .map(str::to_owned)
            .collect::<HashSet<_>>();
        let mut changed = false;
        let report_entity = self.ent(tenant, "bi.report")?;
        let kpi_entity = self.ent(tenant, "bi.kpi")?;
        for metric in &definition.metrics {
            let kpi_id = if let Some(existing) = tx
                .query_opt(
                    "SELECT id::text FROM bi__kpi WHERE tenant_id = $1 AND lower(btrim(name)) = lower(btrim($2)) LIMIT 1",
                    &[&tenant.id, &metric.name],
                )
                .await?
            {
                existing.get::<_, String>(0)
            } else {
                let report = self
                    .create_in(
                        tx,
                        &Actor::System,
                        tenant,
                        &report_entity,
                        json!({
                            "name": format!("{} · Nguồn KPI", metric.name),
                            "query": {
                                "source": metric.source,
                                "aggregate": { "operation": metric.operation, "field": metric.field },
                                "filters": metric.filters,
                                "limit": 1
                            }
                        })
                        .as_object()
                        .cloned()
                        .unwrap_or_default(),
                        &super::Opts::silent_top(),
                    )
                    .await?;
                self.create_in(
                    tx,
                    &Actor::System,
                    tenant,
                    &kpi_entity,
                    json!({
                        "name": metric.name,
                        "report": report.get("id").and_then(Value::as_str).unwrap_or_default()
                    })
                    .as_object()
                    .cloned()
                    .unwrap_or_default(),
                    &super::Opts::silent_top(),
                )
                .await?
                .get("id")
                .and_then(Value::as_str)
                .map(str::to_owned)
                .ok_or_else(|| ApiError::internal("Default industry KPI has no id"))?
            };
            if widget_kpis.insert(kpi_id.clone()) {
                widgets.push(json!({ "type": "kpi", "kpi": kpi_id }));
                changed = true;
            }
        }
        if changed {
            tx.execute(
                "UPDATE bi__dashboard SET widgets = $3 WHERE tenant_id = $1 AND id::text = $2",
                &[&tenant.id, &dashboard_id, &json!(widgets)],
            )
            .await?;
        }
        Ok(())
    }

    pub async fn list_tenants(&self) -> R<Vec<Value>> {
        let conn = self.pool.get().await?;
        let rows = conn.query("SELECT jsonb_build_object('id', id, 'name', name, 'vertical', vertical, 'planId', plan_id, 'suspended', suspended, 'createdAt', created_at) FROM osp_tenants ORDER BY created_at", &[]).await?;
        Ok(rows.into_iter().map(|r| r.get(0)).collect())
    }

    pub async fn enable_modules(&self, t: &Tenant, ids: &[String]) -> R<Vec<String>> {
        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, &t.id, true).await?;
        let row = tx
            .query_opt(
                "SELECT modules FROM osp_tenants WHERE id = $1 FOR UPDATE",
                &[&t.id],
            )
            .await?
            .ok_or_else(|| ApiError::new(404, "TENANT_NOT_FOUND", "Không tìm thấy doanh nghiệp"))?;
        let current_modules: Vec<String> = row.get(0);
        let mut want = current_modules.clone();
        want.extend(ids.iter().cloned());
        let target = self
            .reg
            .closure(&want)
            .map_err(|e| ApiError::new(404, "MODULE_NOT_FOUND", e))?;
        let added: Vec<String> = target
            .iter()
            .filter(|m| !current_modules.contains(m))
            .cloned()
            .collect();
        if added.is_empty() {
            tx.commit().await?;
            return Ok(added);
        }
        let mut next = t.clone();
        next.modules = target.clone();
        tx.execute(
            "UPDATE osp_tenants SET modules = $2 WHERE id = $1",
            &[&t.id, &target],
        )
        .await?;
        for mid in &added {
            let seeds = &self.reg.modules[mid].seeds;
            if !seeds.is_empty() {
                self.apply_seeds(&tx, &next, mid, seeds).await?;
            }
        }
        if added.iter().any(|module| module == "accounting") {
            let standard = t.setting_str("accountingStandard").unwrap_or("tt99_2025");
            self.seed_accounting_chart_template(&tx, &next, standard)
                .await?;
        }
        if next.has_module("payroll")
            && next.has_module("accounting")
            && added
                .iter()
                .any(|module| module == "payroll" || module == "accounting")
        {
            self.seed_default_vietnam_2026_tax_policy(&tx, &next)
                .await?;
            self.seed_default_vietnam_2026_contribution_policies(&tx, &next)
                .await?;
        }
        self.audit_raw(
            &tx,
            &t.id,
            "system",
            "module.enable",
            None,
            Some(added.join(",")),
        )
        .await?;
        tx.commit().await?;
        self.invalidate(&t.id);
        Ok(added)
    }

    pub async fn disable_module(&self, t: &Tenant, id: &str) -> R<()> {
        let m = self.reg.modules.get(id).ok_or_else(|| {
            ApiError::new(404, "MODULE_NOT_FOUND", format!("Không có module {id}"))
        })?;
        if m.core {
            return Err(ApiError::new(
                409,
                "CORE_MODULE",
                format!("Module lõi \"{id}\" không thể tắt"),
            ));
        }
        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, &t.id, true).await?;
        let row = tx
            .query_opt(
                "SELECT modules FROM osp_tenants WHERE id = $1 FOR UPDATE",
                &[&t.id],
            )
            .await?
            .ok_or_else(|| ApiError::new(404, "TENANT_NOT_FOUND", "Không tìm thấy doanh nghiệp"))?;
        let current_modules: Vec<String> = row.get(0);
        let blockers: Vec<String> = self
            .reg
            .dependents(id)
            .into_iter()
            .filter(|d| current_modules.contains(d))
            .collect();
        if !blockers.is_empty() {
            return Err(ApiError::new(
                409,
                "HAS_DEPENDENTS",
                format!(
                    "Không thể tắt \"{id}\": còn module phụ thuộc: {}",
                    blockers.join(", ")
                ),
            ));
        }
        let modules: Vec<String> = current_modules
            .iter()
            .filter(|module| module.as_str() != id)
            .cloned()
            .collect(); // dữ liệu được giữ nguyên
        tx.execute(
            "UPDATE osp_tenants SET modules = $2 WHERE id = $1",
            &[&t.id, &modules],
        )
        .await?;
        self.audit_raw(
            &tx,
            &t.id,
            "system",
            "module.disable",
            None,
            Some(id.to_string()),
        )
        .await?;
        tx.commit().await?;
        self.invalidate(&t.id);
        Ok(())
    }

    pub async fn add_custom_field(&self, t: &Tenant, qname: &str, spec: &Value) -> R<FieldDef> {
        let field = match spec {
            Value::String(s) => parse_field(s).map_err(|e| ApiError::new(422, "BAD_FIELD", e))?,
            Value::Object(_) => serde_json::from_value::<FieldDef>(spec.clone())
                .map_err(|e| ApiError::new(422, "BAD_FIELD", e.to_string()))?,
            _ => return Err(ApiError::new(422, "BAD_FIELD", "Cần khai báo trường")),
        };
        self.add_ext_field_check(t, qname, &field)?;
        let mut ext = t.extensions.clone();
        ext.entry(qname.to_string())
            .or_default()
            .push(field.clone());
        let conn = self.pool.get().await?;
        conn.execute(
            "UPDATE osp_tenants SET extensions = $2 WHERE id = $1",
            &[&t.id, &json!(ext)],
        )
        .await?;
        self.invalidate(&t.id);
        Ok(field)
    }

    pub async fn update_settings(&self, t: &Tenant, patch: &Value) -> R<Value> {
        if let Some(value) = patch.get("einvoiceProvider") {
            if !t.has_module("einvoice") {
                return Err(ApiError::new(
                    404,
                    "MODULE_DISABLED",
                    "Module einvoice chưa được bật cho doanh nghiệp này",
                ));
            }
            let selected = value
                .as_str()
                .filter(|code| !code.trim().is_empty())
                .map(str::trim);
            if (value.is_null() || selected.is_some())
                && !crate::modules::einvoice::provider_is_ready_for_tenant(&t.id, selected)?
            {
                return Err(ApiError::new(
                    422,
                    "EINVOICE_PROVIDER_UNAVAILABLE",
                    "Nhà cung cấp hóa đơn chưa được đăng ký hoặc chưa có cấu hình tài khoản cho doanh nghiệp này",
                ));
            }
        }
        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, &t.id, true).await?;
        let mut settings = tx
            .query_one_row(
                "SELECT settings FROM osp_tenants WHERE id = $1 FOR UPDATE",
                &[&t.id],
            )
            .await?
            .get::<_, Value>(0);
        let Some(obj) = settings.as_object_mut() else {
            return Err(ApiError::new(
                500,
                "BAD_SETTINGS",
                "Cấu hình doanh nghiệp không hợp lệ",
            ));
        };
        let Some(changes) = patch.as_object() else {
            return Err(ApiError::new(422, "BAD_SETTING", "Cần gửi object cài đặt"));
        };
        for (key, value) in changes {
            match key.as_str() {
                "baseCurrency" if value.as_str().is_some_and(|code| !code.trim().is_empty()) => {
                    let code = value
                        .as_str()
                        .unwrap_or_default()
                        .trim()
                        .to_ascii_uppercase();
                    if tx
                        .query_opt(
                            "SELECT id FROM master_data__currency WHERE tenant_id = $1 AND upper(code) = $2 FOR SHARE",
                            &[&t.id, &code],
                        )
                        .await?
                        .is_none()
                    {
                        return Err(ApiError::new(
                            422,
                            "BAD_BASE_CURRENCY",
                            "Tiền tệ cơ sở phải có trong danh mục tiền tệ của doanh nghiệp",
                        ));
                    }
                    let current = obj
                        .get("baseCurrency")
                        .and_then(Value::as_str)
                        .unwrap_or("VND");
                    if current != code && t.has_module("accounting") {
                        let has_financial_history = tx
                            .query_one_row(
                                "SELECT EXISTS(SELECT 1 FROM accounting__journal_entry WHERE tenant_id = $1) OR EXISTS(SELECT 1 FROM accounting__invoice WHERE tenant_id = $1) OR EXISTS(SELECT 1 FROM accounting__bill WHERE tenant_id = $1) OR EXISTS(SELECT 1 FROM accounting__payment WHERE tenant_id = $1)",
                                &[&t.id],
                            )
                            .await?
                            .get::<_, bool>(0);
                        if has_financial_history {
                            return Err(ApiError::new(
                                409,
                                "BASE_CURRENCY_LOCKED",
                                "Không thể đổi tiền tệ cơ sở sau khi doanh nghiệp đã có chứng từ kế toán",
                            ));
                        }
                    }
                    obj.insert(key.clone(), Value::String(code));
                }
                "allowNegativeStock" if value.is_boolean() => {
                    obj.insert(key.clone(), value.clone());
                }
                "enforceBudgetControl" if value.is_boolean() => {
                    obj.insert(key.clone(), value.clone());
                }
                "inventoryCostMethod"
                    if matches!(value.as_str(), Some("moving_average" | "fifo")) =>
                {
                    obj.insert(key.clone(), value.clone());
                }
                "businessTimezone"
                    if value
                        .as_str()
                        .is_some_and(|zone| zone.parse::<chrono_tz::Tz>().is_ok()) =>
                {
                    obj.insert(key.clone(), value.clone());
                }
                "einvoiceProvider" if value.is_null() => {
                    obj.remove(key);
                }
                "einvoiceProvider"
                    if value.as_str().is_some_and(|code| {
                        let code = code.trim();
                        !code.is_empty()
                            && code.len() <= 64
                            && code
                                .bytes()
                                .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-')
                    }) =>
                {
                    let code = value
                        .as_str()
                        .unwrap_or_default()
                        .trim()
                        .to_ascii_lowercase();
                    obj.insert(key.clone(), Value::String(code));
                }
                _ => {
                    return Err(ApiError::new(
                        422,
                        "BAD_SETTING",
                        format!("Cài đặt không hợp lệ: {key}"),
                    ));
                }
            }
        }
        let cost_method = obj
            .get("inventoryCostMethod")
            .and_then(Value::as_str)
            .unwrap_or("moving_average");
        if cost_method == "fifo" && obj.get("allowNegativeStock") == Some(&Value::Bool(true)) {
            return Err(ApiError::new(
                422,
                "BAD_SETTING",
                "FIFO yêu cầu chặn tồn âm để xác định đầy đủ lớp giá vốn",
            ));
        }
        if changes.contains_key("inventoryCostMethod") && !t.has_module("inventory") {
            return Err(ApiError::new(
                404,
                "MODULE_DISABLED",
                "Module inventory chưa được bật cho doanh nghiệp này",
            ));
        }
        if changes.contains_key("enforceBudgetControl") && !t.has_module("budget") {
            return Err(ApiError::new(
                404,
                "MODULE_DISABLED",
                "Module budget chưa được bật cho doanh nghiệp này",
            ));
        }
        if changes.contains_key("einvoiceProvider") && !t.has_module("einvoice") {
            return Err(ApiError::new(
                404,
                "MODULE_DISABLED",
                "Module einvoice chưa được bật cho doanh nghiệp này",
            ));
        }
        let previous_method = tx
            .query_one_row("SELECT settings FROM osp_tenants WHERE id = $1", &[&t.id])
            .await?
            .get::<_, Value>(0)
            .get("inventoryCostMethod")
            .and_then(Value::as_str)
            .unwrap_or("moving_average")
            .to_owned();
        if previous_method != cost_method {
            let stock_exists = tx
                .query_opt(
                    "SELECT 1 FROM inventory__stock_move WHERE tenant_id = $1 UNION ALL SELECT 1 FROM inventory__stock_level WHERE tenant_id = $1 AND (COALESCE(qty, 0) <> 0 OR COALESCE(value, 0) <> 0) LIMIT 1",
                    &[&t.id],
                )
                .await?
                .is_some();
            if stock_exists {
                return Err(ApiError::new(
                    422,
                    "COST_METHOD_LOCKED",
                    "Chỉ đổi được phương pháp giá vốn trước khi có phiếu kho hoặc tồn đầu kỳ",
                ));
            }
        }
        tx.execute(
            "UPDATE osp_tenants SET settings = $2 WHERE id = $1",
            &[&t.id, &settings],
        )
        .await?;
        tx.commit().await?;
        self.invalidate(&t.id);
        Ok(settings)
    }

    /// Xóa vĩnh viễn tenant và toàn bộ dữ liệu (quyền được xóa). Phải gõ lại đúng tên doanh nghiệp.
    pub async fn delete_tenant(&self, actor: &Actor, t: &Tenant, confirm: &str) -> R<()> {
        self.authorize(t, actor, "tenant.delete")?;
        if confirm != t.name {
            return Err(ApiError::new(
                422,
                "CONFIRM_MISMATCH",
                "Tên xác nhận không khớp với tên doanh nghiệp",
            ));
        }
        let mut conn = self.pool.get().await?;
        let tx = Tx::begin(&mut conn, &t.id, true).await?;
        // Hoãn kiểm tra khóa ngoại để xóa theo thứ tự bất kỳ, kiểm tra lại khi COMMIT
        tx.batch("SET CONSTRAINTS ALL DEFERRED").await?;
        let mut tables: Vec<String> = Vec::new();
        for m in &self.reg.order {
            for e in &self.reg.modules[m].entities {
                tables.push(crate::defs::table_name(m, &e.name));
            }
        }
        for q in tables {
            tx.execute(
                &format!(
                    "DELETE FROM {} WHERE tenant_id = $1",
                    crate::schema::quote(&q)
                ),
                &[&t.id],
            )
            .await?;
        }
        for table in ["osp_events", "osp_failures", "osp_outbox"] {
            tx.execute(
                &format!("DELETE FROM {table} WHERE tenant_id = $1"),
                &[&t.id],
            )
            .await?;
        }
        tx.execute("DELETE FROM osp_tenants WHERE id = $1", &[&t.id])
            .await?; // CASCADE: vai trò, người dùng, phiên
        tx.commit().await?;
        self.invalidate(&t.id);
        Ok(())
    }
}
