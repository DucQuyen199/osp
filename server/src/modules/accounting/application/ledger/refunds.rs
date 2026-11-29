use super::*;
use rust_decimal::{Decimal, RoundingStrategy};

fn decimal_column(row: &tokio_postgres::Row, column: usize, event_type: &str) -> R<Decimal> {
    let value: String = row.get(column);
    crate::money::decimal_str(&value).ok_or_else(|| {
        crate::error::ApiError::validation(
            event_type,
            vec!["Stored refund amount exceeds the supported decimal range".into()],
        )
    })
}

fn decimal_value(value: Decimal, event_type: &str) -> R<Value> {
    crate::money::json_number(value).ok_or_else(|| {
        crate::error::ApiError::validation(
            event_type,
            vec!["Refund amount exceeds the supported decimal range".into()],
        )
    })
}
pub(super) async fn handle_event(
    kernel: &Kernel,
    tx: &Tx<'_>,
    tenant: &Tenant,
    event_type: &str,
    event: &Value,
    event_id: Uuid,
    depth: u32,
) -> R<Option<bool>> {
    match event_type {
        "payments.payment_refund.succeeded" => {
            let refund_id = event
                .get("id")
                .and_then(Value::as_str)
                .and_then(|value| Uuid::parse_str(value).ok())
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["Provider refund requires a valid id".into()],
                    )
                })?;
            if tx.query_opt(
                "SELECT id FROM accounting__journal_entry WHERE tenant_id = $1 AND source = 'payment_refund' AND source_id = $2 AND status = 'posted' LIMIT 1 FOR UPDATE",
                &[&tenant.id, &refund_id.to_string()],
            ).await?.is_some() {
                return Ok(Some(true));
            }
            let refund = tx.query_opt(
                "SELECT refund.amount::text, payment.id, payment.amount::text, original.id, COALESCE(original.base_amount, original.amount)::text FROM payments__payment_refund refund JOIN payments__payment_txn payment ON payment.tenant_id = refund.tenant_id AND payment.id = refund.payment_txn JOIN accounting__payment original ON original.tenant_id = payment.tenant_id AND original.source = 'payments' AND original.source_id = payment.id::text WHERE refund.tenant_id = $1 AND refund.id = $2 AND refund.status = 'succeeded' FOR UPDATE OF refund, original",
                &[&tenant.id, &refund_id],
            ).await?.ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Refund has no successful provider record and matching accounting payment".into()]))?;
            let refund_amount = decimal_column(&refund, 0, event_type)?;
            let _payment_id: Uuid = refund.get(1);
            let original_amount = decimal_column(&refund, 2, event_type)?;
            let accounting_payment_id: Uuid = refund.get(3);
            let original_base_amount = decimal_column(&refund, 4, event_type)?;
            if original_amount <= Decimal::ZERO || refund_amount <= Decimal::ZERO {
                return Err(crate::error::ApiError::validation(
                    event_type,
                    vec!["Refund and original payment amounts must be positive".into()],
                ));
            }
            let ratio = refund_amount.checked_div(original_amount).ok_or_else(|| {
                crate::error::ApiError::validation(
                    event_type,
                    vec!["Refund ratio exceeds the supported range".into()],
                )
            })?;
            let base_refund = original_base_amount
                .checked_mul(ratio)
                .map(|amount| {
                    amount.round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero)
                })
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["Refund base amount exceeds the supported range".into()],
                    )
                })?;
            let original = tx.query_opt(
                "SELECT lines FROM accounting__journal_entry WHERE tenant_id = $1 AND source = 'payment' AND source_id = $2 AND status = 'posted' FOR SHARE",
                &[&tenant.id, &accounting_payment_id.to_string()],
            ).await?.ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Provider refund requires the original payment journal to be posted".into()]))?;
            let original_lines: Value = original.get(0);
            let mut lines = reversal::lines_to_reverse(&original_lines, event_type)?;
            scale_reversal_lines(&mut lines, ratio, event_type)?;
            create_posted_journal_decimal(
                kernel,
                tx,
                tenant,
                event_id,
                depth,
                "Hoàn một phần giao dịch qua cổng thanh toán",
                base_refund,
                "payment_refund",
                &refund_id.to_string(),
                lines,
            )
            .await?;
            Ok(Some(true))
        }
        "payments.payment_txn.refunded" => {
            let transaction_id = event
                .get("id")
                .and_then(Value::as_str)
                .and_then(|value| Uuid::parse_str(value).ok())
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["Refunded provider transaction requires a valid id".into()],
                    )
                })?;
            if tx.query_opt(
                "SELECT id FROM payments__payment_refund WHERE tenant_id = $1 AND payment_txn = $2 AND status = 'succeeded' LIMIT 1 FOR UPDATE",
                &[&tenant.id, &transaction_id],
            ).await?.is_some() {
                // Each partial refund already posted its proportional reversal.
                return Ok(Some(true));
            }
            let payment = tx
                .query_opt(
                    "SELECT id, amount::text FROM accounting__payment WHERE tenant_id = $1 AND source = 'payments' AND source_id = $2 FOR UPDATE",
                    &[&tenant.id, &transaction_id.to_string()],
                )
                .await?
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["Provider refund has no matching accounting payment to reverse".into()],
                    )
                })?;
            let payment_id: Uuid = payment.get(0);
            let amount = decimal_column(&payment, 1, event_type)?;
            let original = tx
                .query_opt(
                    "SELECT lines FROM accounting__journal_entry WHERE tenant_id = $1 AND source = 'payment' AND source_id = $2 AND status = 'posted' FOR SHARE",
                    &[&tenant.id, &payment_id.to_string()],
                )
                .await?
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["Provider refund requires the original payment journal to be posted".into()],
                    )
                })?;
            let original_lines: Value = original.get(0);
            let reversal_lines = reversal::lines_to_reverse(&original_lines, event_type)?;
            create_posted_journal_decimal(
                kernel,
                tx,
                tenant,
                event_id,
                depth,
                "Hoàn tiền giao dịch qua cổng thanh toán",
                amount,
                "payment_refund",
                &transaction_id.to_string(),
                reversal_lines,
            )
            .await?;
            Ok(Some(true))
        }
        "events.ticket.refunded" => {
            let ticket_id = event
                .get("id")
                .and_then(Value::as_str)
                .and_then(|value| Uuid::parse_str(value).ok())
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["Hoàn vé cần mã vé hợp lệ".into()],
                    )
                })?;
            let ticket = tx
                .query_opt(
                    "SELECT status, refund_reason FROM events__ticket WHERE tenant_id = $1 AND id = $2 FOR UPDATE",
                    &[&tenant.id, &ticket_id],
                )
                .await?
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["Không tìm thấy vé trong tenant hiện tại".into()],
                    )
                })?;
            let ticket_status: String = ticket.get(0);
            let refund_reason: Option<String> = ticket.get(1);
            if ticket_status != "refunded"
                || refund_reason
                    .as_deref()
                    .is_none_or(|reason| reason.trim().is_empty())
            {
                return Err(crate::error::ApiError::validation(
                    event_type,
                    vec!["Vé cần ở trạng thái đã hoàn và có lý do hoàn".into()],
                ));
            }
            let original_payment = tx
                .query_opt(
                    "SELECT id, amount::text FROM accounting__payment WHERE tenant_id = $1 AND source = 'ticket' AND source_id = $2 FOR UPDATE",
                    &[&tenant.id, &ticket_id.to_string()],
                )
                .await?
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["Không tìm thấy payment gốc của vé để hoàn".into()],
                    )
                })?;
            let original_payment_id: Uuid = original_payment.get(0);
            let amount = decimal_column(&original_payment, 1, event_type)?;
            let original_journal = tx
                .query_opt(
                    "SELECT lines FROM accounting__journal_entry WHERE tenant_id = $1 AND source = 'payment' AND source_id = $2 AND status = 'posted' FOR SHARE",
                    &[&tenant.id, &original_payment_id.to_string()],
                )
                .await?
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["Payment gốc của vé chưa có bút toán đã ghi sổ".into()],
                    )
                })?;
            let lines: Value = original_journal.get(0);
            let reversal_lines = reversal::lines_to_reverse(&lines, event_type)?;
            let ticket_key = ticket_id.to_string();
            create_posted_journal_decimal(
                kernel,
                tx,
                tenant,
                event_id,
                depth,
                "Hoàn tiền vé sự kiện",
                amount,
                "ticket_refund",
                &ticket_key,
                reversal_lines,
            )
            .await?;
            if tx
                .query_opt(
                    "SELECT id FROM accounting__payment WHERE tenant_id = $1 AND source = 'event_ticket_refund' AND source_id = $2 LIMIT 1 FOR UPDATE",
                    &[&tenant.id, &ticket_key],
                )
                .await?
                .is_none()
            {
                let (party, method, tax_rate, tax_name, vat_return_category, tax_amount): (
                    Option<Uuid>,
                    Option<String>,
                    Option<String>,
                    Option<String>,
                    Option<String>,
                    Option<String>,
                ) = tx
                    .query_opt(
                        "SELECT party, method, tax_rate::text, tax_name, vat_return_category, tax_amount::text FROM accounting__payment WHERE tenant_id = $1 AND id = $2",
                        &[&tenant.id, &original_payment_id],
                    )
                    .await?
                    .map(|row| {
                        (
                            row.get(0),
                            row.get(1),
                            row.get(2),
                            row.get(3),
                            row.get(4),
                            row.get(5),
                        )
                    })
                    .ok_or_else(|| {
                        crate::error::ApiError::internal("Ticket payment disappeared during refund")
                    })?;
                let mut data = Map::new();
                let refund_amount = Decimal::ZERO.checked_sub(amount).ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Refund amount exceeds the supported decimal range".into()]))?;
                data.insert("amount".into(), decimal_value(refund_amount, event_type)?);
                if let Some(party) = party {
                    data.insert("party".into(), Value::String(party.to_string()));
                }
                if let Some(method) = method {
                    data.insert("method".into(), Value::String(method));
                }
                if let Some(rate) = tax_rate {
                    let rate = crate::money::decimal_str(&rate).ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Original tax rate is invalid".into()]))?;
                    data.insert("tax_rate".into(), decimal_value(rate, event_type)?);
                }
                if let Some(name) = tax_name {
                    data.insert("tax_name".into(), Value::String(name));
                }
                if let Some(category) = vat_return_category {
                    data.insert("vat_return_category".into(), Value::String(category));
                }
                if let Some(tax) = tax_amount {
                    let refund_tax = if tax.starts_with('-') {
                        crate::money::decimal_str(&tax).ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Original tax amount is invalid".into()]))?
                    } else {
                        Decimal::ZERO.checked_sub(crate::money::decimal_str(&tax).ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Original tax amount is invalid".into()]))?).ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Refund tax amount exceeds the supported decimal range".into()]))?
                    };
                    data.insert("tax_amount".into(), decimal_value(refund_tax, event_type)?);
                }
                data.insert(
                    "source".into(),
                    Value::String("event_ticket_refund".into()),
                );
                data.insert("source_id".into(), Value::String(ticket_key));
                let payment = kernel.ent(tenant, "accounting.payment")?;
                kernel
                    .create_in(
                        tx,
                        &Actor::System,
                        tenant,
                        &payment,
                        data,
                        &Opts {
                            depth: Some(depth + 1),
                            causation: Some(event_id),
                            silent: false,
                        },
                    )
                    .await?;
            }
            Ok(Some(true))
        }
        "pos.pos_order.refunded" => {
            let order_id = event.get("id").and_then(Value::as_str).unwrap_or_default();
            if tx.query_opt("SELECT id FROM accounting__journal_entry WHERE tenant_id = $1 AND source = 'pos_refund' AND source_id = $2 AND status = 'posted' FOR UPDATE", &[&tenant.id, &order_id]).await?.is_some() { return Ok(Some(true)); }
            let original = tx.query_opt("SELECT id, amount::text FROM accounting__payment WHERE tenant_id = $1 AND source = 'pos_order' AND source_id = $2 FOR UPDATE", &[&tenant.id, &order_id]).await?.ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["POS order has no original accounting payment".into()]))?;
            let payment_id: Uuid = original.get(0);
            let amount = decimal_column(&original, 1, event_type)?;
            let journal = tx.query_opt("SELECT lines FROM accounting__journal_entry WHERE tenant_id = $1 AND source = 'payment' AND source_id = $2 AND status = 'posted' FOR SHARE", &[&tenant.id, &payment_id.to_string()]).await?.ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["POS order payment has no posted journal to reverse".into()]))?;
            let reversal_lines = reversal::lines_to_reverse(&journal.get(0), event_type)?;
            create_posted_journal_decimal(
                kernel,
                tx,
                tenant,
                event_id,
                depth,
                "POS order refund",
                amount,
                "pos_refund",
                order_id,
                reversal_lines,
            )
            .await?;
            if tx.query_opt("SELECT id FROM accounting__payment WHERE tenant_id = $1 AND source = 'pos_order_refund' AND source_id = $2 LIMIT 1 FOR UPDATE", &[&tenant.id, &order_id]).await?.is_none() {
                let (party, method, tax_amount): (Option<Uuid>, Option<String>, Option<String>) = tx.query_opt("SELECT party, method, tax_amount::text FROM accounting__payment WHERE tenant_id = $1 AND id = $2", &[&tenant.id, &payment_id]).await?.map(|row| (row.get(0), row.get(1), row.get(2))).ok_or_else(|| crate::error::ApiError::internal("POS accounting payment disappeared during refund"))?;
                let mut data = Map::new();
                let refund_amount = Decimal::ZERO.checked_sub(amount).ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Refund amount exceeds the supported range".into()]))?;
                data.insert("amount".into(), decimal_value(refund_amount, event_type)?);
                if let Some(party) = party { data.insert("party".into(), Value::String(party.to_string())); }
                if let Some(method) = method { data.insert("method".into(), Value::String(method)); }
                if let Some(tax) = tax_amount {
                    let tax = crate::money::decimal_str(&tax).ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Original POS tax amount is invalid".into()]))?;
                    data.insert("tax_amount".into(), decimal_value(Decimal::ZERO.checked_sub(tax).ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["Refund tax exceeds the supported range".into()]))?, event_type)?);
                }
                data.insert("source".into(), Value::String("pos_order_refund".into()));
                data.insert("source_id".into(), Value::String(order_id.to_owned()));
                let payment = kernel.ent(tenant, "accounting.payment")?;
                kernel.create_in(tx, &Actor::System, tenant, &payment, data, &Opts { depth: Some(depth + 1), causation: Some(event_id), silent: false }).await?;
            }
            Ok(Some(true))
        }
        "pos.pos_return.received" => {
            let return_id = event.get("id").and_then(Value::as_str).unwrap_or_default();
            let order_id = event
                .get("pos_order")
                .and_then(Value::as_str)
                .unwrap_or_default();
            if tx.query_opt("SELECT id FROM accounting__journal_entry WHERE tenant_id = $1 AND source = 'pos_refund' AND source_id = $2 AND status = 'posted' FOR UPDATE", &[&tenant.id, &return_id]).await?.is_some() { return Ok(Some(true)); }
            let original = tx.query_opt("SELECT id, amount::text, COALESCE(tax_amount, 0)::text FROM accounting__payment WHERE tenant_id = $1 AND source = 'pos_order' AND source_id = $2 FOR UPDATE", &[&tenant.id, &order_id]).await?.ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["POS order has no original accounting payment".into()]))?;
            let payment_id: Uuid = original.get(0);
            let original_amount = decimal_column(&original, 1, event_type)?;
            let original_tax = decimal_column(&original, 2, event_type)?;
            let refund_amount = event
                .get("total")
                .and_then(crate::money::decimal)
                .ok_or_else(|| {
                    crate::error::ApiError::validation(
                        event_type,
                        vec!["POS return has no valid amount".into()],
                    )
                })?;
            let refund_tax = event
                .get("tax_total")
                .and_then(crate::money::decimal)
                .unwrap_or_default();
            let original_net = original_amount.checked_sub(original_tax);
            let refund_net = refund_amount.checked_sub(refund_tax);
            if refund_amount <= Decimal::ZERO
                || refund_amount > original_amount
                || refund_tax < Decimal::ZERO
                || refund_tax > original_tax
                || refund_net.is_none_or(|net| net < Decimal::ZERO)
                || original_net.is_none_or(|net| net <= Decimal::ZERO)
            {
                return Err(crate::error::ApiError::validation(
                    event_type,
                    vec!["POS return amount and tax must fit the original transaction".into()],
                ));
            }
            let journal = tx.query_opt("SELECT lines FROM accounting__journal_entry WHERE tenant_id = $1 AND source = 'payment' AND source_id = $2 AND status = 'posted' FOR SHARE", &[&tenant.id, &payment_id.to_string()]).await?.ok_or_else(|| crate::error::ApiError::validation(event_type, vec!["POS order payment has no posted journal to reverse".into()]))?;
            let mut reversal_lines = reversal::lines_to_reverse(&journal.get(0), event_type)?;
            let tax_account = if original_tax > Decimal::ZERO {
                tx.query_opt(
                    "SELECT id FROM accounting__account WHERE tenant_id = $1 AND code = '3331' FOR SHARE",
                    &[&tenant.id],
                )
                .await?
                .map(|row| row.get::<_, Uuid>(0))
            } else {
                None
            };
            scale_pos_return_lines(
                &mut reversal_lines,
                refund_amount,
                refund_net.unwrap_or_default(),
                refund_tax,
                tax_account,
                event_type,
            )?;
            create_posted_journal_decimal(
                kernel,
                tx,
                tenant,
                event_id,
                depth,
                "POS partial return",
                refund_amount,
                "pos_refund",
                return_id,
                reversal_lines,
            )
            .await?;
            let original_data = tx.query_opt("SELECT party, method FROM accounting__payment WHERE tenant_id = $1 AND id = $2", &[&tenant.id, &payment_id]).await?.ok_or_else(|| crate::error::ApiError::internal("Original POS payment disappeared during return posting"))?;
            let party: Option<Uuid> = original_data.get(0);
            let method: Option<String> = original_data.get(1);
            let mut data = Map::new();
            data.insert(
                "amount".into(),
                decimal_value(
                    Decimal::ZERO.checked_sub(refund_amount).ok_or_else(|| {
                        crate::error::ApiError::validation(
                            event_type,
                            vec!["Refund amount exceeds the supported range".into()],
                        )
                    })?,
                    event_type,
                )?,
            );
            if let Some(party) = party {
                data.insert("party".into(), Value::String(party.to_string()));
            }
            if let Some(method) = method {
                data.insert("method".into(), Value::String(method));
            }
            if let Some(tax) = event.get("tax_total").and_then(crate::money::decimal) {
                data.insert(
                    "tax_amount".into(),
                    decimal_value(
                        Decimal::ZERO.checked_sub(tax).ok_or_else(|| {
                            crate::error::ApiError::validation(
                                event_type,
                                vec!["Refund tax exceeds the supported range".into()],
                            )
                        })?,
                        event_type,
                    )?,
                );
            }
            data.insert("source".into(), Value::String("pos_order_refund".into()));
            data.insert("source_id".into(), Value::String(return_id.to_owned()));
            let payment = kernel.ent(tenant, "accounting.payment")?;
            kernel
                .create_in(
                    tx,
                    &Actor::System,
                    tenant,
                    &payment,
                    data,
                    &Opts {
                        depth: Some(depth + 1),
                        causation: Some(event_id),
                        silent: false,
                    },
                )
                .await?;
            Ok(Some(true))
        }
        _ => Ok(None),
    }
}

fn scale_pos_return_lines(
    lines: &mut Vec<Value>,
    refund_total: Decimal,
    refund_net: Decimal,
    refund_tax: Decimal,
    tax_account: Option<Uuid>,
    event_type: &str,
) -> R<()> {
    let mut cash_lines = Vec::new();
    let mut revenue_lines = Vec::new();
    let mut tax_lines = Vec::new();
    for (index, line) in lines.iter().enumerate() {
        let account = line
            .get("account")
            .and_then(Value::as_str)
            .and_then(|value| Uuid::parse_str(value).ok());
        let debit = line
            .get("debit")
            .and_then(crate::money::decimal)
            .unwrap_or_default();
        let credit = line
            .get("credit")
            .and_then(crate::money::decimal)
            .unwrap_or_default();
        if tax_account.is_some() && account == tax_account {
            tax_lines.push(index);
        } else if debit > Decimal::ZERO {
            revenue_lines.push(index);
        } else if credit > Decimal::ZERO {
            cash_lines.push(index);
        }
    }
    scale_pos_return_component(lines, &cash_lines, "credit", refund_total, event_type)?;
    scale_pos_return_component(lines, &revenue_lines, "debit", refund_net, event_type)?;
    scale_pos_return_component(lines, &tax_lines, "debit", refund_tax, event_type)?;
    lines.retain(|line| {
        line.get("debit")
            .and_then(crate::money::decimal)
            .unwrap_or_default()
            > Decimal::ZERO
            || line
                .get("credit")
                .and_then(crate::money::decimal)
                .unwrap_or_default()
                > Decimal::ZERO
    });
    if lines.iter().any(|line| {
        line.get("debit")
            .and_then(crate::money::decimal)
            .unwrap_or_default()
            != Decimal::ZERO
            && line
                .get("credit")
                .and_then(crate::money::decimal)
                .unwrap_or_default()
                != Decimal::ZERO
    }) {
        return Err(crate::error::ApiError::validation(
            event_type,
            vec!["POS return journal contains an invalid mixed-side line".into()],
        ));
    }
    let debit_total = lines
        .iter()
        .filter_map(|line| line.get("debit").and_then(crate::money::decimal))
        .try_fold(Decimal::ZERO, |sum, value| sum.checked_add(value))
        .ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["POS return debit total exceeds the supported range".into()],
            )
        })?;
    let credit_total = lines
        .iter()
        .filter_map(|line| line.get("credit").and_then(crate::money::decimal))
        .try_fold(Decimal::ZERO, |sum, value| sum.checked_add(value))
        .ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["POS return credit total exceeds the supported range".into()],
            )
        })?;
    if debit_total != credit_total || debit_total != refund_total {
        return Err(crate::error::ApiError::validation(
            event_type,
            vec!["POS return journal does not balance to the refund total".into()],
        ));
    }
    Ok(())
}

fn scale_pos_return_component(
    lines: &mut [Value],
    indexes: &[usize],
    side: &str,
    target: Decimal,
    event_type: &str,
) -> R<()> {
    if indexes.is_empty() {
        return if target == Decimal::ZERO {
            Ok(())
        } else {
            Err(crate::error::ApiError::validation(
                event_type,
                vec!["POS return journal is missing a required account line".into()],
            ))
        };
    }
    let original_total = indexes
        .iter()
        .filter_map(|index| lines[*index].get(side).and_then(crate::money::decimal))
        .try_fold(Decimal::ZERO, |sum, amount| sum.checked_add(amount))
        .ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["POS return journal component exceeds the supported range".into()],
            )
        })?;
    let ratio = if original_total == Decimal::ZERO {
        if target != Decimal::ZERO {
            return Err(crate::error::ApiError::validation(
                event_type,
                vec!["POS return journal component has no original value".into()],
            ));
        }
        Decimal::ZERO
    } else {
        target.checked_div(original_total).ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["POS return component ratio exceeds the supported range".into()],
            )
        })?
    };
    let opposite = if side == "debit" { "credit" } else { "debit" };
    let mut scaled_total = Decimal::ZERO;
    for index in indexes {
        let original = lines[*index]
            .get(side)
            .and_then(crate::money::decimal)
            .unwrap_or_default();
        let scaled = original
            .checked_mul(ratio)
            .map(|value| {
                value
                    .round_dp_with_strategy(2, rust_decimal::RoundingStrategy::MidpointAwayFromZero)
            })
            .ok_or_else(|| {
                crate::error::ApiError::validation(
                    event_type,
                    vec!["POS return journal component exceeds the supported range".into()],
                )
            })?;
        lines[*index][side] = crate::money::json_number(scaled).ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["POS return journal amount cannot be serialized".into()],
            )
        })?;
        lines[*index][opposite] = crate::money::json_number(Decimal::ZERO).unwrap_or(Value::Null);
        scaled_total = scaled_total.checked_add(scaled).ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["POS return journal total exceeds the supported range".into()],
            )
        })?;
    }
    let residual = target.checked_sub(scaled_total).ok_or_else(|| {
        crate::error::ApiError::validation(
            event_type,
            vec!["POS return rounding residual exceeds the supported range".into()],
        )
    })?;
    let index = *indexes.last().expect("non-empty component indexes");
    let corrected = lines[index]
        .get(side)
        .and_then(crate::money::decimal)
        .unwrap_or_default()
        .checked_add(residual)
        .filter(|value| *value >= Decimal::ZERO)
        .ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["POS return rounding cannot be balanced".into()],
            )
        })?;
    lines[index][side] = crate::money::json_number(corrected).ok_or_else(|| {
        crate::error::ApiError::validation(
            event_type,
            vec!["POS return journal amount cannot be serialized".into()],
        )
    })?;
    Ok(())
}

fn scale_reversal_lines(lines: &mut [Value], ratio: Decimal, event_type: &str) -> R<()> {
    let mut debit_total = Decimal::ZERO;
    let mut credit_total = Decimal::ZERO;
    let mut last_credit = None;
    for (index, line) in lines.iter_mut().enumerate() {
        let debit = line
            .get("debit")
            .and_then(crate::money::decimal)
            .unwrap_or_default();
        let credit = line
            .get("credit")
            .and_then(crate::money::decimal)
            .unwrap_or_default();
        let debit = debit
            .checked_mul(ratio)
            .map(|amount| amount.round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero))
            .ok_or_else(|| {
                crate::error::ApiError::validation(
                    event_type,
                    vec!["Refund journal exceeds the supported range".into()],
                )
            })?;
        let credit = credit
            .checked_mul(ratio)
            .map(|amount| amount.round_dp_with_strategy(2, RoundingStrategy::MidpointAwayFromZero))
            .ok_or_else(|| {
                crate::error::ApiError::validation(
                    event_type,
                    vec!["Refund journal exceeds the supported range".into()],
                )
            })?;
        line["debit"] = crate::money::json_number(debit).ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["Refund journal amount exceeds the supported range".into()],
            )
        })?;
        line["credit"] = crate::money::json_number(credit).ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["Refund journal amount exceeds the supported range".into()],
            )
        })?;
        debit_total = debit_total.checked_add(debit).ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["Refund journal total exceeds the supported range".into()],
            )
        })?;
        credit_total = credit_total.checked_add(credit).ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["Refund journal total exceeds the supported range".into()],
            )
        })?;
        if credit > Decimal::ZERO {
            last_credit = Some(index);
        }
    }
    if debit_total != credit_total {
        let Some(index) = last_credit else {
            return Err(crate::error::ApiError::validation(
                event_type,
                vec!["Refund journal cannot be balanced after currency rounding".into()],
            ));
        };
        let adjustment = debit_total.checked_sub(credit_total).ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["Refund journal balance exceeds the supported range".into()],
            )
        })?;
        let credit = lines[index]
            .get("credit")
            .and_then(crate::money::decimal)
            .unwrap_or_default()
            .checked_add(adjustment)
            .filter(|value| *value >= Decimal::ZERO)
            .ok_or_else(|| {
                crate::error::ApiError::validation(
                    event_type,
                    vec!["Refund journal rounding cannot be balanced".into()],
                )
            })?;
        lines[index]["credit"] = crate::money::json_number(credit).ok_or_else(|| {
            crate::error::ApiError::validation(
                event_type,
                vec!["Refund journal amount exceeds the supported range".into()],
            )
        })?;
    }
    Ok(())
}
