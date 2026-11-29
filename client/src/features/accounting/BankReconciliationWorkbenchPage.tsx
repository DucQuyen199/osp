import { useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { selectableTableRowProps } from '../../lib/accessibility.ts';
import { absDecimal, compareDecimals } from '../../lib/decimal.ts';
import { fmtDate, fmtMoney, statusLabel, uiTextWith } from '../../lib/i18n.ts';
import { can, recordLabel } from '../../lib/state.ts';
import { recordHref } from '../../lib/routes.ts';
import bankReconciliationEnglish from './bank-reconciliation.en.ts';
import { useBankReconciliationData } from './hooks/useBankReconciliationData.ts';
import { isBankAccount, useBankReconciliationWorkflow } from './hooks/useBankReconciliationWorkflow.ts';
import BankStatementLinesTable from './components/BankStatementLinesTable.tsx';
import BankFeedSchedulePanel from './components/BankFeedSchedulePanel.tsx';

const t = (text: string): string => uiTextWith(text, bankReconciliationEnglish);

export default function BankReconciliationWorkbenchPage() {
  useDocumentTitle(`${t('Đối soát ngân hàng')} · OSP Suite`);
  const [statementId, setStatementId] = useState('');
  const data = useBankReconciliationData(statementId, t);
  const { statements, linesLoading, accounts, currencies, loading, error: dataError, loadLines } = data;
  const bankFeedScheduleConnectors = data.connectors.filter((connector) =>
    ['casso_bank_feed', 'sepay_bank_feed', 'plaid_bank_feed', 'salt_edge_bank_feed'].includes((connector.config as { adapter?: string } | undefined)?.adapter || ''),
  );
  const {
    statementForm, setStatementForm, lineForm, setLineForm, statementFile, setStatementFile,
    bankFeedConnectorId, setBankFeedConnectorId, cassoSyncFrom, setCassoSyncFrom, cassoSyncTo, setCassoSyncTo,
    matchChoices, setMatchChoices, ignoreReasons, setIgnoreReasons, ignoreOpen, setIgnoreOpen,
    matcherOpen, candidateLoading, invoiceSuggestions, invoiceSuggestionLoading,
    busy, error, notice, selected, selectedBankFeed, bankFeedConnectors, syncAccountMapped, selectedLines,
    totals, currencyCode, readyToReconcile, load, createStatement, importFile, syncCasso, createLine,
    candidatesFor, paymentLabel, journalLabel, autoMatch, deleteLine, findCandidates, manualMatch,
    suggestInvoices, settlementHref, ignoreLine, reconcile, cancelStatement,
  } = useBankReconciliationWorkflow({ data, statementId, setStatementId, t });
  const selectedAdapter = (selectedBankFeed?.config as { adapter?: string } | undefined)?.adapter;
  return <div className="page">
    <div className="page-head"><div><h1>{t('Đối soát ngân hàng')}</h1><p className="sub">{t('Nhập sao kê, khớp từng giao dịch với payment hoặc bút toán đã ghi sổ, giải trình dòng bỏ qua và khóa kỳ khi số dư khớp.')}</p></div><button className="btn btn-secondary" type="button" disabled={loading || Boolean(busy)} onClick={async () => { await load(); await loadLines(statementId); }}>{t('Làm mới')}</button></div>
    {(error || dataError) && <div className="alert danger" role="alert">{t(error || dataError)}</div>}{notice && <div className="alert success" role="status">{t(notice)}</div>}
    {can('accounting.bank_statement.create') && <section className="card card-pad"><h2>{t('Mở sao kê ngân hàng')}</h2><form className="form-grid" onSubmit={createStatement}>
      <label className="field"><span className="label">{t('Tài khoản ngân hàng *')}</span><select className="select" required value={statementForm.account} onChange={(event) => setStatementForm((form) => ({ ...form, account: event.target.value }))}><option value="">{t('Chọn tài khoản nhóm 112')}</option>{[...accounts.values()].filter(isBankAccount).map((account) => <option key={account.id} value={account.id}>{account.code} · {account.name}</option>)}</select></label>
      <label className="field"><span className="label">{t('Đồng tiền sao kê *')}</span><select className="select" required value={statementForm.currency} onChange={(event) => setStatementForm((form) => ({ ...form, currency: event.target.value }))}><option value="">{t('Chọn đồng tiền')}</option>{[...currencies.values()].map((currency) => <option key={currency.id} value={currency.id}>{currency.code} · {currency.name}</option>)}</select></label>
      <label className="field"><span className="label">{t('Số sao kê *')}</span><input className="input" required value={statementForm.statement_number} onChange={(event) => setStatementForm((form) => ({ ...form, statement_number: event.target.value }))}/></label>
      <label className="field"><span className="label">{t('Từ ngày *')}</span><input className="input" required type="date" value={statementForm.start_date} onChange={(event) => setStatementForm((form) => ({ ...form, start_date: event.target.value }))}/></label>
      <label className="field"><span className="label">{t('Đến ngày *')}</span><input className="input" required type="date" min={statementForm.start_date} value={statementForm.end_date} onChange={(event) => setStatementForm((form) => ({ ...form, end_date: event.target.value }))}/></label>
      <label className="field"><span className="label">{t('Số dư đầu kỳ *')}</span><input className="input num" required type="number" step="any" value={statementForm.opening_balance} onChange={(event) => setStatementForm((form) => ({ ...form, opening_balance: event.target.value }))}/></label>
      <label className="field"><span className="label">{t('Số dư cuối kỳ theo ngân hàng *')}</span><input className="input num" required type="number" step="any" value={statementForm.closing_balance} onChange={(event) => setStatementForm((form) => ({ ...form, closing_balance: event.target.value }))}/></label>
      <div className="row full"><span className="grow"/><button className="btn btn-primary" disabled={Boolean(busy) || loading || !statementForm.account || !statementForm.currency}>{t('Mở sao kê nháp')}</button></div>
    </form></section>}
    <div className="layout-split u-mt-16" >
      <section className="card card-pad"><h2>{t('Kỳ sao kê')}</h2>{loading ? <div className="skeleton" data-h="row"/> : !statements.length ? <div className="empty">{t('Chưa có sao kê ngân hàng.')}</div> : <div className="table-wrap"><table className="table"><thead><tr><th>{t('Số sao kê *')}</th><th>{t('Khoảng ngày')}</th><th>{t('Tài khoản')}</th><th>{t('Trạng thái')}</th></tr></thead><tbody>{statements.map((row) => <tr {...selectableTableRowProps} key={row.id} aria-selected={row.id === statementId} className={[row.id === statementId ? 'selected' : '', 'u-pointer'].filter(Boolean).join(' ')} onClick={() => setStatementId(row.id)} ><td><strong>{row.statement_number}</strong><div className="small muted">{currencies.get(row.currency)?.code || ''}</div></td><td>{fmtDate(row.start_date)} – {fmtDate(row.end_date)}</td><td>{accounts.get(row.account)?.code || '112'}</td><td><span className="badge warning">{statusLabel(row.status || '')}</span></td></tr>)}</tbody></table></div>}</section>
      {selected && <section className="card card-pad"><div className="row wrap"><div><h2>{t('Sao kê {number}').replace('{number}', selected.statement_number)}</h2><div className="small muted">{accounts.get(selected.account) ? recordLabel('accounting.account', accounts.get(selected.account)) : t('Tài khoản 112')} · {fmtDate(selected.start_date)} – {fmtDate(selected.end_date)} · {currencyCode}</div></div><span className="grow"/><span className={`badge ${selected.status === 'reconciled' ? 'success' : 'warning'}`}>{statusLabel(selected.status || '')}</span>{selected.status === 'draft' && can('accounting.bank_statement.cancelled') && <button className="btn btn-ghost btn-sm" disabled={Boolean(busy)} onClick={cancelStatement}>{t('Hủy sao kê')}</button>}</div>
        <div className="stats u-mt-12" ><div className="card stat"><span className="stat-label">{t('Giao dịch Có')}</span><strong className="stat-value num">{fmtMoney(totals.credits, currencyCode)}</strong></div><div className="card stat"><span className="stat-label">{t('Giao dịch Nợ')}</span><strong className="stat-value num">{fmtMoney(totals.debits, currencyCode)}</strong></div><div className="card stat"><span className="stat-label">{t('Khớp / bỏ qua')}</span><strong className="stat-value">{totals.matched} / {totals.ignored}</strong><span className="small muted">{t('Còn {count} chưa xử lý').replace('{count}', String(totals.unmatched))}</span></div><div className="card stat"><span className="stat-label">{t('Số dư tính toán / sao kê')}</span><strong className="stat-value num">{fmtMoney(totals.calculated, currencyCode)}</strong><span className={`small ${compareDecimals(absDecimal(totals.difference), '0.005') <= 0 ? 'muted' : 'danger'}`}>{t('Chênh lệch {amount}').replace('{amount}', fmtMoney(totals.difference, currencyCode))}</span></div></div>
        {selected.status === 'draft' && <><div className="row wrap u-mt-12" ><label className="field grow"><span className="label">{t('Tệp CSV, CAMT.053, MT940, OFX/QFX hoặc JSON Casso')}</span><input className="input" type="file" accept=".csv,.xml,.camt,.mt940,.940,.sta,.ofx,.qfx,.json,text/csv,application/xml,text/xml,application/x-mt940,application/x-ofx,application/json" disabled={Boolean(busy)} onChange={(event) => setStatementFile(event.target.files?.[0] || null)}/></label><button className="btn btn-secondary" type="button" disabled={!statementFile || Boolean(busy)} onClick={importFile}>{t('Nhập {format}').replace('{format}', statementFile && /\.json$/i.test(statementFile.name) ? 'Casso JSON' : statementFile && /\.(xml|camt)$/i.test(statementFile.name) ? 'CAMT.053' : statementFile && /\.(mt940|940|sta)$/i.test(statementFile.name) ? 'MT940' : statementFile && /\.(ofx|qfx)$/i.test(statementFile.name) ? 'OFX/QFX' : 'CSV')}</button><a className="small" href={recordHref('accounting.bank_statement', selected.id)}>{t('Mở chi tiết / sửa số dư')}</a></div><p className="small muted">{t('Với CAMT.053, MT940, OFX/QFX và Casso, hãy cấu hình IBAN hoặc mã tài khoản tương ứng trên tài khoản kế toán đã chọn trước khi nhập.')}</p>
          {bankFeedConnectors.length > 0 && <div className="row wrap u-mt-12"><label className="field"><span className="label">{t('Bank feed connector')}</span><select className="select" value={bankFeedConnectorId} onChange={(event) => setBankFeedConnectorId(event.target.value)}>{bankFeedConnectors.map((connector) => <option key={connector.id} value={connector.id}>{connector.name}</option>)}</select></label><label className="field"><span className="label">{t('Từ ngày đồng bộ')}</span><input className="input" type="date" min={selected.start_date} max={selected.end_date} value={cassoSyncFrom} onChange={(event) => setCassoSyncFrom(event.target.value)}/></label><label className="field"><span className="label">{t('Đến ngày đồng bộ')}</span><input className="input" type="date" min={cassoSyncFrom || selected.start_date} max={selected.end_date} value={cassoSyncTo} onChange={(event) => setCassoSyncTo(event.target.value)}/></label><button className="btn btn-secondary" type="button" disabled={Boolean(busy) || !bankFeedConnectorId || !syncAccountMapped || !cassoSyncFrom || !cassoSyncTo || cassoSyncFrom > cassoSyncTo} onClick={syncCasso}>{t('Đồng bộ từ {provider} API').replace('{provider}', selectedAdapter === 'sepay_bank_feed' ? 'SePay' : selectedAdapter === 'plaid_bank_feed' ? 'Plaid' : selectedAdapter === 'salt_edge_bank_feed' ? 'Salt Edge' : 'Casso')}</button></div>}          {selected && <BankFeedSchedulePanel statement={selected} connectors={bankFeedScheduleConnectors} translate={t}/>}
          {can('accounting.bank_statement_line.create') && <form className="form-grid u-mt-12" onSubmit={createLine}><div className="full"><h3>{t('Thêm giao dịch thủ công')}</h3></div><label className="field"><span className="label">{t('Ngày giao dịch *')}</span><input className="input" required type="date" min={selected.start_date} max={selected.end_date} value={lineForm.transaction_date} onChange={(event) => setLineForm((form) => ({ ...form, transaction_date: event.target.value }))}/></label><label className="field"><span className="label">{t('Chiều tiền *')}</span><select className="select" value={lineForm.direction} onChange={(event) => setLineForm((form) => ({ ...form, direction: event.target.value }))}><option value="credit">{t('Có · tiền vào')}</option><option value="debit">{t('Nợ · tiền ra')}</option></select></label><label className="field"><span className="label">{t('Số tiền *')}</span><input className="input num" required type="number" min="0.01" step="any" value={lineForm.amount} onChange={(event) => setLineForm((form) => ({ ...form, amount: event.target.value }))}/></label><label className="field"><span className="label">{t('Mã tham chiếu')}</span><input className="input" value={lineForm.reference} onChange={(event) => setLineForm((form) => ({ ...form, reference: event.target.value }))}/></label><label className="field"><span className="label">{t('Diễn giải')}</span><input className="input" value={lineForm.description} onChange={(event) => setLineForm((form) => ({ ...form, description: event.target.value }))}/></label><div className="row full"><span className="grow"/><button className="btn btn-secondary" disabled={Boolean(busy) || !lineForm.amount}>{t('Thêm dòng')}</button></div></form>}
        </>}
        <BankStatementLinesTable
          lines={selectedLines} loading={linesLoading} draft={selected.status === 'draft'} busy={busy}
          currencyCode={currencyCode} t={t} fmtDate={fmtDate} fmtMoney={fmtMoney} statusLabel={statusLabel}
          candidatesFor={candidatesFor} paymentLabel={paymentLabel} journalLabel={journalLabel}
          matcherOpen={matcherOpen} candidateLoading={candidateLoading} matchChoices={matchChoices}
          invoiceSuggestions={invoiceSuggestions} invoiceSuggestionLoading={invoiceSuggestionLoading}
          ignoreOpen={ignoreOpen} ignoreReasons={ignoreReasons}
          permissions={{
            match: can('accounting.bank_statement_line.matched'),
            delete: can('accounting.bank_statement_line.delete'),
            findCandidates: can('accounting.payment.read') && can('accounting.journal_entry.read'),
            invoiceSuggestions: can('accounting.invoice.read') && can('accounting.settlement_batch.create'),
            ignore: can('accounting.bank_statement_line.ignored'),
            update: can('accounting.bank_statement_line.update'),
          }}
          onAutoMatch={autoMatch} onDeleteLine={deleteLine} onFindCandidates={findCandidates}
          onMatchChoiceChange={(line, value) => setMatchChoices((current) => ({ ...current, [line.id]: value }))}
          onManualMatch={manualMatch}
          onSuggestInvoices={suggestInvoices} settlementHref={settlementHref}
          onToggleIgnore={(line) => setIgnoreOpen((current) => ({ ...current, [line.id]: !current[line.id] }))}
          onIgnoreReasonChange={(line, value) => setIgnoreReasons((current) => ({ ...current, [line.id]: value }))}
          onIgnoreLine={ignoreLine}
        />        {selected.status === 'draft' && <div className="row wrap u-mt-14" ><span className="small muted">{t('Số cuối kỳ tính từ đầu kỳ + tiền vào − tiền ra. Mọi dòng cần được khớp hoặc có lý do bỏ qua.')}</span><span className="grow"/><button className="btn btn-primary" disabled={Boolean(busy) || !readyToReconcile || !can('accounting.bank_statement.reconciled')} onClick={reconcile}>{t('Đối soát và khóa sao kê')}</button></div>}
      </section>}
    </div>
    <p className="small muted u-mt-12" >{t('Tự khớp chỉ chạy khi backend tìm được duy nhất một bút toán TK 112 đã ghi sổ đúng ngày, chiều và số tiền. Khi có nhiều ứng viên, chọn payment hoặc bút toán thủ công; server vẫn kiểm tra đồng tiền, số tiền quy đổi và việc một bút toán không bị dùng hai lần.')}</p>
  </div>;
}
