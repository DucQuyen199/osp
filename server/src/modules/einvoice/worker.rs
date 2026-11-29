//! Durable tenant-scoped issuance and cancellation worker.
use super::{
    EInvoiceProvider, EInvoiceProviderRegistry, HttpEInvoiceProvider, HttpEInvoiceProviderConfig,
    SePayEInvoiceProvider, SePayEInvoiceProviderConfig,
};
use crate::{
    db::Tx,
    error::{ApiError, R},
    kernel::{Actor, Kernel, Opts, Tenant},
};
use futures::{StreamExt, stream};
use serde_json::{Map, Value, json};
use std::{env, sync::Arc, time::Duration};
use uuid::Uuid;

const BATCH_SIZE: i64 = 10;
const MAX_PROVIDER_TIMEOUT_SECONDS: i64 = 120;
const LEASE_MARGIN_SECONDS: i64 = 60;
const DEFAULT_PROVIDER_CONCURRENCY: usize = 2;
const MAX_PROVIDER_CONCURRENCY: usize = 16;
const MAX_AUTOMATIC_ATTEMPTS: i64 = 8;

struct Job {
    tenant_id: String,
    id: Uuid,
    lease_token: String,
    operation: String,
    request_payload: Value,
    provider_response: Value,
    provider_reference: Option<String>,
    original_einvoice: Option<Uuid>,
    cancellation_reason: Option<String>,
    correction_reason: Option<String>,
    adjustment_type: Option<String>,
    provider_code: Option<String>,
    attempts: i64,
}

/// Process one bounded batch from every tenant with e-invoice enabled.
/// Without OSP_EINVOICE_ENDPOINT the queue remains untouched.
pub async fn run_once(kernel: &Kernel) -> R<usize> {
    let Some(registry) = configured_provider_registry()? else {
        return Ok(0);
    };
    run_once_with_registry(kernel, &registry).await
}

/// Process a bounded batch using an injected vendor adapter.
pub async fn run_once_with_provider(kernel: &Kernel, provider: &dyn EInvoiceProvider) -> R<usize> {
    let resolve = |_tenant: &Tenant, _job: &Job| Some(provider);
    run_once_resolved(kernel, &resolve).await
}

/// Process queued requests using registered adapters. A request's saved
/// provider code takes precedence, followed by the tenant's configured code,
/// then the registry default.
pub async fn run_once_with_registry(
    kernel: &Kernel,
    registry: &EInvoiceProviderRegistry,
) -> R<usize> {
    if registry.is_empty() {
        return Ok(0);
    }
    let resolve = |tenant: &Tenant, job: &Job| {
        let code = job
            .provider_code
            .as_deref()
            .or(tenant.setting_str("einvoiceProvider"))
            .or(registry.default_code())?;
        registry.get(code)
    };
    run_once_resolved(kernel, &resolve).await
}

async fn run_once_resolved<'a>(
    kernel: &Kernel,
    resolve: &'a (dyn Fn(&Tenant, &Job) -> Option<&'a dyn EInvoiceProvider> + Sync),
) -> R<usize> {
    let concurrency = provider_concurrency()?;
    let tenant_ids: Vec<String> = {
        let conn = kernel.pool.get().await?;
        conn.query(
            "SELECT id FROM osp_tenants WHERE NOT suspended ORDER BY id",
            &[],
        )
        .await?
        .into_iter()
        .map(|row| row.get(0))
        .collect()
    };
    let mut processed = 0;
    for tenant_id in tenant_ids {
        let tenant = match kernel.tenant(&tenant_id).await {
            Ok(tenant) => tenant,
            Err(error) => {
                tracing::warn!(tenant_id = %tenant_id, error = %error, "e-invoice worker could not load tenant");
                continue;
            }
        };
        if tenant.suspended || !tenant.has_module("einvoice") {
            continue;
        }
        let jobs = claim(kernel, &tenant, BATCH_SIZE, lease_seconds(concurrency)).await?;
        processed += jobs.len();
        stream::iter(jobs)
            .for_each_concurrent(concurrency, |job| {
                let tenant = tenant.clone();
                async move {
                    let Some(provider) = resolve(&tenant, &job) else {
                        if let Err(error) = fail_unconfigured_provider(kernel, &tenant, &job).await {
                            tracing::error!(einvoice_id = %job.id, tenant_id = %job.tenant_id, error = %error, "e-invoice adapter resolution failed");
                        }
                        return;
                    };
                    if let Err(error) = process(kernel, &tenant, provider, &job).await {
                        tracing::error!(einvoice_id = %job.id, tenant_id = %job.tenant_id, error = %error, "e-invoice job failed");
                    }
                }
            })
            .await;
    }
    Ok(processed)
}

fn provider_concurrency() -> R<usize> {
    let Ok(value) = env::var("OSP_EINVOICE_CONCURRENCY") else {
        return Ok(DEFAULT_PROVIDER_CONCURRENCY);
    };
    value
        .parse::<usize>()
        .ok()
        .filter(|value| (1..=MAX_PROVIDER_CONCURRENCY).contains(value))
        .ok_or_else(|| {
            ApiError::new(
                500,
                "EINVOICE_CONFIG",
                format!(
                    "OSP_EINVOICE_CONCURRENCY must be between 1 and {MAX_PROVIDER_CONCURRENCY}"
                ),
            )
        })
}

fn lease_seconds(concurrency: usize) -> i64 {
    let waves = (BATCH_SIZE as usize).div_ceil(concurrency.max(1));
    waves as i64 * MAX_PROVIDER_TIMEOUT_SECONDS + LEASE_MARGIN_SECONDS
}

fn configured_provider_registry() -> R<Option<EInvoiceProviderRegistry>> {
    let mut registry = EInvoiceProviderRegistry::new();
    let mut defaults = Vec::new();
    if let Some(endpoint) = env::var("OSP_EINVOICE_ENDPOINT")
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
    {
        let timeout = match env::var("OSP_EINVOICE_TIMEOUT_SEC") {
            Ok(value) => value
                .parse::<u64>()
                .ok()
                .filter(|seconds| (1..=120).contains(seconds))
                .ok_or_else(|| {
                    ApiError::new(
                        500,
                        "EINVOICE_CONFIG",
                        "OSP_EINVOICE_TIMEOUT_SEC must be between 1 and 120",
                    )
                })?,
            Err(_) => 30,
        };
        let provider = Arc::new(HttpEInvoiceProvider::new(HttpEInvoiceProviderConfig {
            code: env::var("OSP_EINVOICE_PROVIDER")
                .ok()
                .filter(|value| !value.trim().is_empty())
                .unwrap_or_else(|| "rest".into()),
            endpoint,
            bearer_token: env::var("OSP_EINVOICE_TOKEN").ok(),
            timeout: Duration::from_secs(timeout),
        })?);
        defaults.push(provider.code().to_owned());
        registry.register(provider)?;
    }
    if env::var("OSP_SEPAY_EINVOICE_CLIENT_ID").is_ok() {
        let config = SePayEInvoiceProviderConfig::from_env()?;
        let provider = Arc::new(SePayEInvoiceProvider::new(config)?);
        defaults.push(provider.code().to_owned());
        registry.register(provider)?;
    }
    if registry.is_empty() {
        return Ok(None);
    }
    let selected_default = env::var("OSP_EINVOICE_DEFAULT_PROVIDER")
        .ok()
        .filter(|value| !value.trim().is_empty())
        .or_else(|| defaults.first().cloned())
        .expect("non-empty provider registry has a default candidate");
    registry.set_default(&selected_default)?;
    Ok(Some(registry))
}

/// Return only adapters registered by this server and show whether each one
/// has the tenant-specific account mapping required to receive new invoices.
pub fn provider_catalog_for_tenant(tenant_id: &str) -> R<Value> {
    let Some(registry) = configured_provider_registry()? else {
        return Ok(json!({ "defaultProvider": null, "providers": [] }));
    };
    let providers = registry
        .provider_codes()
        .into_iter()
        .filter_map(|code| {
            let provider = registry.get(&code)?;
            Some(json!({
                "code": code,
                "isDefault": registry.default_code() == Some(code.as_str()),
                "ready": provider.is_configured_for_tenant(tenant_id),
            }))
        })
        .collect::<Vec<_>>();
    Ok(json!({
        "defaultProvider": registry.default_code(),
        "providers": providers,
    }))
}

/// Validate a tenant override, or the configured default when `code` is None.
pub fn provider_is_ready_for_tenant(tenant_id: &str, code: Option<&str>) -> R<bool> {
    let Some(registry) = configured_provider_registry()? else {
        return Ok(false);
    };
    let Some(code) = code.or(registry.default_code()) else {
        return Ok(false);
    };
    Ok(registry
        .get(code)
        .is_some_and(|provider| provider.is_configured_for_tenant(tenant_id)))
}

/// Validate a SePay replacement locally before persisting it in the queue.
/// No provider request is sent by this check.
pub fn validate_replacement_request_for_tenant(
    tenant_id: &str,
    request: &Value,
    original_reference: &str,
    reason: &str,
) -> R<()> {
    let Some(registry) = configured_provider_registry()? else {
        return Err(ApiError::new(
            503,
            "EINVOICE_CONFIG",
            "No e-invoice provider is configured on this server",
        ));
    };
    let provider = registry.get("sepay").ok_or_else(|| {
        ApiError::new(
            409,
            "EINVOICE_CONFIG",
            "SePay must be configured to replace a SePay invoice",
        )
    })?;
    provider.validate_replace(tenant_id, request, original_reference, reason)
}

/// Validate a SePay adjustment locally before its durable queue row is saved.
pub fn validate_adjustment_request_for_tenant(
    tenant_id: &str,
    request: &Value,
    original_reference: &str,
    adjustment_type: &str,
    reason: &str,
) -> R<()> {
    let Some(registry) = configured_provider_registry()? else {
        return Err(ApiError::new(
            503,
            "EINVOICE_CONFIG",
            "No e-invoice provider is configured on this server",
        ));
    };
    let provider = registry.get("sepay").ok_or_else(|| {
        ApiError::new(
            409,
            "EINVOICE_CONFIG",
            "SePay must be configured to adjust a SePay invoice",
        )
    })?;
    provider.validate_adjust(
        tenant_id,
        request,
        original_reference,
        adjustment_type,
        reason,
    )
}

async fn claim(kernel: &Kernel, tenant: &Tenant, limit: i64, lease_seconds: i64) -> R<Vec<Job>> {
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &tenant.id, true).await?;
    let lease_token = Uuid::new_v4().to_string();
    let rows = tx
        .query(
            "WITH ready AS ( \
               SELECT id FROM einvoice__einvoice \
               WHERE tenant_id = $1 AND status IN ('pending', 'cancellation_pending') \
                 AND (retry_at IS NULL OR retry_at <= now()) \
                 AND (lease_until IS NULL OR lease_until <= now()) \
               ORDER BY created_at, id FOR UPDATE SKIP LOCKED LIMIT $2 \
             ) \
             UPDATE einvoice__einvoice e \
             SET attempts = COALESCE(e.attempts, 0) + 1, lease_until = now() + ($3::bigint * interval '1 second'), lease_token = $4, updated_at = now() \
             FROM ready WHERE e.tenant_id = $1 AND e.id = ready.id \
             RETURNING e.id, e.operation, e.request_payload, e.provider_response, e.provider_reference, e.cancellation_reason, e.provider, e.original_einvoice, e.correction_reason, e.adjustment_type, e.attempts::bigint",
            &[&tenant.id, &limit, &lease_seconds, &lease_token],
        )
        .await?;
    tx.commit().await?;
    Ok(rows
        .into_iter()
        .map(|row| Job {
            tenant_id: tenant.id.clone(),
            id: row.get(0),
            lease_token: lease_token.clone(),
            operation: row
                .get::<_, Option<String>>(1)
                .unwrap_or_else(|| "issue".into()),
            request_payload: row.get::<_, Option<Value>>(2).unwrap_or(Value::Null),
            provider_response: row.get::<_, Option<Value>>(3).unwrap_or(Value::Null),
            provider_reference: row.get(4),
            cancellation_reason: row.get(5),
            provider_code: row.get(6),
            original_einvoice: row.get(7),
            correction_reason: row.get(8),
            adjustment_type: row.get(9),
            attempts: row.get(10),
        })
        .collect())
}

async fn process(
    kernel: &Kernel,
    tenant: &Tenant,
    provider: &dyn EInvoiceProvider,
    job: &Job,
) -> R<()> {
    if job.provider_code.is_none()
        && !checkpoint_provider(kernel, tenant, job, provider.code()).await?
    {
        return Ok(());
    }
    let mut sepay_create_checkpointed = false;
    let mut sepay_replace_checkpointed = false;
    let mut sepay_adjust_checkpointed = false;
    let result = match job.operation.as_str() {
        "issue" => {
            let mut request = job.request_payload.clone();
            if let Some(object) = request.as_object_mut() {
                object.insert("idempotency_key".into(), Value::String(job.id.to_string()));
            }
            let sepay = provider.code() == "sepay";
            let started = job
                .provider_response
                .get("_osp_create_started")
                .and_then(Value::as_bool)
                == Some(true);
            let outcome_unknown = job
                .provider_response
                .get("_osp_outcome_unknown")
                .and_then(Value::as_bool)
                == Some(true);
            let should_start =
                sepay && job.provider_reference.is_none() && !started && !outcome_unknown;
            let validation = if should_start {
                provider.validate_issue(&tenant.id, &request)
            } else {
                Ok(())
            };
            if let Err(error) = validation {
                Err(error)
            } else {
                if should_start {
                    if !checkpoint_sepay_create(kernel, tenant, job).await? {
                        return Ok(());
                    }
                    sepay_create_checkpointed = true;
                }
                if sepay && let Some(object) = request.as_object_mut() {
                    object.insert(
                        "provider_reference".into(),
                        job.provider_reference
                            .clone()
                            .map(Value::String)
                            .unwrap_or(Value::Null),
                    );
                    object.insert(
                        "provider_state".into(),
                        if sepay_create_checkpointed {
                            serde_json::json!({"_osp_create_authorized": true})
                        } else {
                            job.provider_response.clone()
                        },
                    );
                }
                provider.issue(&tenant.id, &request).await.map(|result| {
                    let mut patch = Map::new();
                    patch.insert("provider".into(), Value::String(provider.code().to_owned()));
                    patch.insert("number".into(), Value::String(result.number));
                    put_optional(&mut patch, "serial", result.serial);
                    put_optional(&mut patch, "lookup_code", result.lookup_code);
                    put_optional(&mut patch, "provider_reference", result.provider_reference);
                    patch.insert("provider_response".into(), result.response);
                    patch.insert("provider_error".into(), Value::Null);
                    patch.insert("lease_until".into(), Value::Null);
                    patch.insert("lease_token".into(), Value::Null);
                    ("issued", patch)
                })
            }
        }
        "replace" => {
            let reason = job.correction_reason.as_deref().unwrap_or_default();
            let mut request = job.request_payload.clone();
            let fallback_reference = job
                .original_einvoice
                .map(|id| id.to_string())
                .unwrap_or_default();
            let original_reference = request
                .get("original_invoice_reference_code")
                .and_then(Value::as_str)
                .unwrap_or(&fallback_reference)
                .to_owned();
            let provider_reference_code = request
                .get("provider_reference_code")
                .and_then(Value::as_str)
                .map(str::to_owned)
                .unwrap_or_else(|| job.id.to_string());
            if let Some(object) = request.as_object_mut() {
                object.insert(
                    "idempotency_key".into(),
                    Value::String(provider_reference_code),
                );
                object.insert(
                    "provider_reference".into(),
                    job.provider_reference
                        .clone()
                        .map(Value::String)
                        .unwrap_or(Value::Null),
                );
                object.insert(
                    "provider_state".into(),
                    if sepay_replace_checkpointed {
                        serde_json::json!({"_osp_replace_authorized": true})
                    } else {
                        job.provider_response.clone()
                    },
                );
            }
            let sepay = provider.code() == "sepay";
            let started = job
                .provider_response
                .get("_osp_replace_started")
                .and_then(Value::as_bool)
                == Some(true);
            let outcome_unknown = job
                .provider_response
                .get("_osp_outcome_unknown")
                .and_then(Value::as_bool)
                == Some(true);
            let should_start =
                sepay && job.provider_reference.is_none() && !started && !outcome_unknown;
            let validation = if should_start {
                provider.validate_replace(&tenant.id, &request, &original_reference, reason)
            } else {
                Ok(())
            };
            if let Err(error) = validation {
                Err(error)
            } else {
                if should_start {
                    if !checkpoint_sepay_replace(kernel, tenant, job).await? {
                        return Ok(());
                    }
                    sepay_replace_checkpointed = true;
                    if let Some(object) = request.as_object_mut() {
                        object.insert(
                            "provider_state".into(),
                            serde_json::json!({"_osp_replace_authorized": true}),
                        );
                    }
                }
                provider
                    .replace(&tenant.id, &request, &original_reference, reason)
                    .await
                    .map(|result| {
                        let mut patch = Map::new();
                        patch.insert("provider".into(), Value::String(provider.code().to_owned()));
                        patch.insert("number".into(), Value::String(result.number));
                        put_optional(&mut patch, "serial", result.serial);
                        put_optional(&mut patch, "lookup_code", result.lookup_code);
                        put_optional(&mut patch, "provider_reference", result.provider_reference);
                        patch.insert("provider_response".into(), result.response);
                        patch.insert("provider_error".into(), Value::Null);
                        patch.insert("lease_until".into(), Value::Null);
                        patch.insert("lease_token".into(), Value::Null);
                        ("issued", patch)
                    })
            }
        }
        "adjust" => {
            let adjustment_type = job.adjustment_type.as_deref().unwrap_or_default();
            let reason = job.correction_reason.as_deref().unwrap_or_default();
            let mut request = job.request_payload.clone();
            let fallback_reference = job
                .original_einvoice
                .map(|id| id.to_string())
                .unwrap_or_default();
            let original_reference = request
                .get("original_invoice_reference_code")
                .and_then(Value::as_str)
                .unwrap_or(&fallback_reference)
                .to_owned();
            let provider_reference_code = request
                .get("provider_reference_code")
                .and_then(Value::as_str)
                .map(str::to_owned)
                .unwrap_or_else(|| job.id.to_string());
            if let Some(object) = request.as_object_mut() {
                object.insert(
                    "idempotency_key".into(),
                    Value::String(provider_reference_code),
                );
                object.insert(
                    "provider_reference".into(),
                    job.provider_reference
                        .clone()
                        .map(Value::String)
                        .unwrap_or(Value::Null),
                );
                object.insert(
                    "provider_state".into(),
                    if sepay_adjust_checkpointed {
                        json!({"_osp_adjust_authorized": true})
                    } else {
                        job.provider_response.clone()
                    },
                );
            }
            let sepay = provider.code() == "sepay";
            let started = job
                .provider_response
                .get("_osp_adjust_started")
                .and_then(Value::as_bool)
                == Some(true);
            let outcome_unknown = job
                .provider_response
                .get("_osp_outcome_unknown")
                .and_then(Value::as_bool)
                == Some(true);
            let should_start =
                sepay && job.provider_reference.is_none() && !started && !outcome_unknown;
            let validation = if should_start {
                provider.validate_adjust(
                    &tenant.id,
                    &request,
                    &original_reference,
                    adjustment_type,
                    reason,
                )
            } else {
                Ok(())
            };
            if let Err(error) = validation {
                Err(error)
            } else {
                if should_start {
                    if !checkpoint_sepay_adjust(kernel, tenant, job).await? {
                        return Ok(());
                    }
                    sepay_adjust_checkpointed = true;
                    if let Some(object) = request.as_object_mut() {
                        object.insert(
                            "provider_state".into(),
                            json!({"_osp_adjust_authorized": true}),
                        );
                    }
                }
                provider
                    .adjust(
                        &tenant.id,
                        &request,
                        &original_reference,
                        adjustment_type,
                        reason,
                    )
                    .await
                    .map(|result| {
                        let mut patch = Map::new();
                        patch.insert("provider".into(), Value::String(provider.code().to_owned()));
                        patch.insert("number".into(), Value::String(result.number));
                        put_optional(&mut patch, "serial", result.serial);
                        put_optional(&mut patch, "lookup_code", result.lookup_code);
                        put_optional(&mut patch, "provider_reference", result.provider_reference);
                        patch.insert("provider_response".into(), result.response);
                        patch.insert("provider_error".into(), Value::Null);
                        patch.insert("lease_until".into(), Value::Null);
                        patch.insert("lease_token".into(), Value::Null);
                        ("issued", patch)
                    })
            }
        }
        "cancel" => {
            let reference = job.provider_reference.as_deref().unwrap_or_default();
            let reason = job.cancellation_reason.as_deref().unwrap_or_default();
            provider
                .cancel(&tenant.id, reference, reason)
                .await
                .map(|result| {
                    let mut patch = Map::new();
                    if let Some(reference) = result.provider_reference {
                        patch.insert("provider_reference".into(), Value::String(reference));
                    }
                    patch.insert("cancellation_response".into(), result.response);
                    patch.insert("provider_error".into(), Value::Null);
                    patch.insert("lease_until".into(), Value::Null);
                    patch.insert("lease_token".into(), Value::Null);
                    ("cancelled", patch)
                })
        }
        _ => Err(ApiError::new(
            500,
            "EINVOICE_OPERATION",
            "Unsupported e-invoice operation",
        )),
    };
    match result {
        Ok((action, mut patch)) => {
            if action == "issued"
                && patch
                    .get("provider_response")
                    .and_then(Value::as_object)
                    .is_some_and(|response| {
                        response.get("_osp_pending").and_then(Value::as_bool) == Some(true)
                    })
            {
                patch.remove("number");
                let reference = patch
                    .get("provider_reference")
                    .cloned()
                    .unwrap_or(Value::Null);
                if reference.as_str().is_none_or(str::is_empty) {
                    patch.insert("provider_error".into(), Value::String("EINVOICE_PROVIDER_RESPONSE: pending invoice response is missing its tracking reference".into()));
                    patch.insert("retry_at".into(), Value::Null);
                    patch.insert("lease_until".into(), Value::Null);
                    patch.insert("lease_token".into(), Value::Null);
                    return finish(kernel, tenant, job, "failed", patch).await;
                }
                let delay = patch
                    .get("provider_response")
                    .and_then(|value| value.get("_osp_retry_after_seconds"))
                    .and_then(Value::as_i64)
                    .unwrap_or(60)
                    .clamp(15, 3600);
                let next = chrono::Utc::now()
                    .checked_add_signed(chrono::Duration::seconds(delay))
                    .ok_or_else(|| {
                        ApiError::internal("E-invoice poll time exceeds supported date range")
                    })?;
                patch.insert("retry_at".into(), Value::String(next.to_rfc3339()));
                patch.insert("lease_until".into(), Value::Null);
                patch.insert("lease_token".into(), Value::Null);
                return defer(kernel, tenant, job, patch).await;
            }
            patch.insert("retry_at".into(), Value::Null);
            finish(kernel, tenant, job, action, patch).await
        }
        Err(error) => {
            let mut patch = Map::new();
            patch.insert(
                "provider_error".into(),
                Value::String(format!("{}: {}", error.code, error.message)),
            );
            if error.code == "EINVOICE_PROVIDER_UNKNOWN" {
                patch.insert(
                    "provider_response".into(),
                    serde_json::json!({"_osp_outcome_unknown": true}),
                );
                patch.insert("retry_at".into(), Value::Null);
                patch.insert("lease_until".into(), Value::Null);
                patch.insert("lease_token".into(), Value::Null);
                return finish(kernel, tenant, job, "failed", patch).await;
            }
            if provider.code() == "sepay"
                && job.provider_reference.is_none()
                && (sepay_create_checkpointed
                    || sepay_replace_checkpointed
                    || sepay_adjust_checkpointed
                    || job
                        .provider_response
                        .get("_osp_create_started")
                        .and_then(Value::as_bool)
                        == Some(true)
                    || job
                        .provider_response
                        .get("_osp_replace_started")
                        .and_then(Value::as_bool)
                        == Some(true)
                    || job
                        .provider_response
                        .get("_osp_adjust_started")
                        .and_then(Value::as_bool)
                        == Some(true))
                && matches!(
                    error.code.as_str(),
                    "EINVOICE_PROVIDER_REJECTED"
                        | "EINVOICE_PROVIDER_TEMPORARY"
                        | "EINVOICE_PROVIDER_UNAVAILABLE"
                )
            {
                // A resolved synchronous rejection or pre-submit transient
                // response means the provider did not accept this create/correction request.
                patch.insert("provider_response".into(), Value::Null);
            }
            let retry_at =
                if is_transient_provider_error(&error) && job.attempts < MAX_AUTOMATIC_ATTEMPTS {
                    let delay = retry_delay_seconds(job.attempts);
                    let next = chrono::Utc::now()
                        .checked_add_signed(chrono::Duration::seconds(delay))
                        .ok_or_else(|| {
                            ApiError::internal("E-invoice retry time exceeds supported date range")
                        })?;
                    Some(Value::String(next.to_rfc3339()))
                } else {
                    None
                };
            patch.insert("retry_at".into(), retry_at.unwrap_or(Value::Null));
            patch.insert("lease_until".into(), Value::Null);
            patch.insert("lease_token".into(), Value::Null);
            finish(kernel, tenant, job, "failed", patch).await
        }
    }
}

async fn fail_unconfigured_provider(kernel: &Kernel, tenant: &Tenant, job: &Job) -> R<()> {
    let code = job
        .provider_code
        .as_deref()
        .or(tenant.setting_str("einvoiceProvider"))
        .unwrap_or("<default>");
    let mut patch = Map::new();
    patch.insert(
        "provider_error".into(),
        Value::String(format!(
            "EINVOICE_CONFIG: e-invoice adapter '{code}' is not registered"
        )),
    );
    patch.insert("retry_at".into(), Value::Null);
    patch.insert("lease_until".into(), Value::Null);
    patch.insert("lease_token".into(), Value::Null);
    finish(kernel, tenant, job, "failed", patch).await
}

fn is_transient_provider_error(error: &ApiError) -> bool {
    matches!(
        error.code.as_str(),
        "EINVOICE_PROVIDER_UNAVAILABLE" | "EINVOICE_PROVIDER_TEMPORARY"
    )
}

fn retry_delay_seconds(attempts: i64) -> i64 {
    let exponent = attempts.saturating_sub(1).clamp(0, 9) as u32;
    (60_i64 * 2_i64.pow(exponent)).min(6 * 60 * 60)
}

async fn finish(
    kernel: &Kernel,
    tenant: &Tenant,
    job: &Job,
    action: &str,
    patch: Map<String, Value>,
) -> R<()> {
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &job.tenant_id, true).await?;
    let lease = tx
        .query_opt(
            "SELECT lease_token FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&job.tenant_id, &job.id],
        )
        .await?;
    if lease
        .as_ref()
        .and_then(|row| row.get::<_, Option<String>>(0))
        .as_deref()
        != Some(job.lease_token.as_str())
    {
        tx.commit().await?;
        return Ok(());
    }
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    kernel
        .update_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &job.id.to_string(),
            patch,
            &Opts::top(),
        )
        .await?;
    kernel
        .act_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &job.id.to_string(),
            action,
            &Opts::top(),
        )
        .await?;
    if action == "issued" && matches!(job.operation.as_str(), "replace" | "adjust") {
        let original = job.original_einvoice.ok_or_else(|| {
            ApiError::new(
                500,
                "EINVOICE_ORIGINAL_MISSING",
                "Replacement job is missing its original e-invoice reference",
            )
        })?;
        kernel
            .act_in(
                &tx,
                &Actor::System,
                tenant,
                &entity,
                &original.to_string(),
                if job.operation == "replace" {
                    "replaced"
                } else {
                    "adjusted"
                },
                &Opts::top(),
            )
            .await?;
    }
    tx.commit().await
}

async fn defer(kernel: &Kernel, tenant: &Tenant, job: &Job, patch: Map<String, Value>) -> R<()> {
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &job.tenant_id, true).await?;
    let lease = tx
        .query_opt(
            "SELECT lease_token FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&job.tenant_id, &job.id],
        )
        .await?;
    if lease
        .as_ref()
        .and_then(|row| row.get::<_, Option<String>>(0))
        .as_deref()
        != Some(job.lease_token.as_str())
    {
        tx.commit().await?;
        return Ok(());
    }
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    kernel
        .update_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &job.id.to_string(),
            patch,
            &Opts::top(),
        )
        .await?;
    tx.commit().await
}

async fn checkpoint_sepay_create(kernel: &Kernel, tenant: &Tenant, job: &Job) -> R<bool> {
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &job.tenant_id, true).await?;
    let lease = tx
        .query_opt(
            "SELECT lease_token FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&job.tenant_id, &job.id],
        )
        .await?;
    if lease
        .as_ref()
        .and_then(|row| row.get::<_, Option<String>>(0))
        .as_deref()
        != Some(job.lease_token.as_str())
    {
        tx.commit().await?;
        return Ok(false);
    }
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    kernel
        .update_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &job.id.to_string(),
            serde_json::json!({"provider_response":{"_osp_create_started":true}})
                .as_object()
                .cloned()
                .unwrap_or_default(),
            &Opts::top(),
        )
        .await?;
    tx.commit().await?;
    Ok(true)
}

async fn checkpoint_sepay_replace(kernel: &Kernel, tenant: &Tenant, job: &Job) -> R<bool> {
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &job.tenant_id, true).await?;
    let lease = tx
        .query_opt(
            "SELECT lease_token FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&job.tenant_id, &job.id],
        )
        .await?;
    if lease
        .as_ref()
        .and_then(|row| row.get::<_, Option<String>>(0))
        .as_deref()
        != Some(job.lease_token.as_str())
    {
        tx.commit().await?;
        return Ok(false);
    }
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    kernel
        .update_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &job.id.to_string(),
            serde_json::json!({"provider_response":{"_osp_replace_started":true}})
                .as_object()
                .cloned()
                .unwrap_or_default(),
            &Opts::top(),
        )
        .await?;
    tx.commit().await?;
    Ok(true)
}

async fn checkpoint_sepay_adjust(kernel: &Kernel, tenant: &Tenant, job: &Job) -> R<bool> {
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &job.tenant_id, true).await?;
    let lease = tx
        .query_opt(
            "SELECT lease_token FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&job.tenant_id, &job.id],
        )
        .await?;
    if lease
        .as_ref()
        .and_then(|row| row.get::<_, Option<String>>(0))
        .as_deref()
        != Some(job.lease_token.as_str())
    {
        tx.commit().await?;
        return Ok(false);
    }
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    kernel
        .update_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &job.id.to_string(),
            json!({"provider_response":{"_osp_adjust_started":true}})
                .as_object()
                .cloned()
                .unwrap_or_default(),
            &Opts::top(),
        )
        .await?;
    tx.commit().await?;
    Ok(true)
}

async fn checkpoint_provider(
    kernel: &Kernel,
    tenant: &Tenant,
    job: &Job,
    provider_code: &str,
) -> R<bool> {
    let mut conn = kernel.pool.get().await?;
    let tx = Tx::begin(&mut conn, &job.tenant_id, true).await?;
    let lease = tx
        .query_opt(
            "SELECT lease_token FROM einvoice__einvoice WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
            &[&job.tenant_id, &job.id],
        )
        .await?;
    if lease
        .as_ref()
        .and_then(|row| row.get::<_, Option<String>>(0))
        .as_deref()
        != Some(job.lease_token.as_str())
    {
        tx.commit().await?;
        return Ok(false);
    }
    let entity = kernel.ent(tenant, "einvoice.einvoice")?;
    kernel
        .update_in(
            &tx,
            &Actor::System,
            tenant,
            &entity,
            &job.id.to_string(),
            serde_json::json!({"provider": provider_code})
                .as_object()
                .cloned()
                .unwrap_or_default(),
            &Opts::top(),
        )
        .await?;
    tx.commit().await?;
    Ok(true)
}

fn put_optional(patch: &mut Map<String, Value>, key: &str, value: Option<String>) {
    patch.insert(
        key.to_owned(),
        value.map(Value::String).unwrap_or(Value::Null),
    );
}
