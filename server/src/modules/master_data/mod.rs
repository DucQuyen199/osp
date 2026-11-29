//! Master-data bounded context shared by business modules.
mod application;
mod domain;
mod persistence;
pub mod unit_conversion;
pub use application::{effective_tax_date, prepare_document, tax_validity_message};
pub use domain::validate;
pub use persistence::validate_persistence;
