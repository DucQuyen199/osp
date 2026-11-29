//! E-invoice issuance tracking and source-event handling.
mod application;
mod domain;
mod persistence;
mod provider;
mod worker;
pub use application::{
    handle_source_event, request_adjustment, request_replacement, update_adjustment,
    update_replacement,
};
pub use domain::{prepare_action, validate_action, validate_remove, validate_update};
pub use persistence::validate_persistence;
pub use provider::{
    CancellationResult, EInvoiceProvider, EInvoiceProviderRegistry, HttpEInvoiceProvider,
    HttpEInvoiceProviderConfig, IssueResult, SePayEInvoiceProvider, SePayEInvoiceProviderConfig,
    SePayTenantConfig,
};
pub use worker::{
    provider_catalog_for_tenant, provider_is_ready_for_tenant, run_once, run_once_with_provider,
    run_once_with_registry, validate_adjustment_request_for_tenant,
    validate_replacement_request_for_tenant,
};

pub(crate) fn scheduled_jobs() -> Vec<crate::defs::JobSpec> {
    vec![
        crate::modules::scheduled_job_with_filter(
            "retry-transient-invoice-issue",
            "Thử lại phát hành hóa đơn điện tử có thể phục hồi",
            "einvoice",
            serde_json::json!({ "status": "failed", "operation": "issue" }),
            "retry_at",
            "lte",
            "retry_due",
        ),
        crate::modules::scheduled_job_with_filter(
            "retry-transient-invoice-cancellation",
            "Thử lại yêu cầu hủy hóa đơn điện tử có thể phục hồi",
            "einvoice",
            serde_json::json!({ "status": "failed", "operation": "cancel" }),
            "retry_at",
            "lte",
            "retry_cancellation_due",
        ),
        crate::modules::scheduled_job_with_filter(
            "retry-transient-invoice-replacement",
            "Thử lại yêu cầu thay thế hóa đơn điện tử có thể phục hồi",
            "einvoice",
            serde_json::json!({ "status": "failed", "operation": "replace" }),
            "retry_at",
            "lte",
            "retry_replacement_due",
        ),
        crate::modules::scheduled_job_with_filter(
            "retry-transient-invoice-adjustment",
            "Thử lại yêu cầu điều chỉnh hóa đơn điện tử có thể phục hồi",
            "einvoice",
            serde_json::json!({ "status": "failed", "operation": "adjust" }),
            "retry_at",
            "lte",
            "retry_adjustment_due",
        ),
    ]
}
