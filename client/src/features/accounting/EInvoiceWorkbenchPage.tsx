import { useEffect, useMemo, useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { selectableTableRowProps } from '../../lib/accessibility.ts';
import { statusLabel, fmtDateTime, uiText, uiLocale } from '../../lib/i18n.ts';
import { app, can } from '../../lib/state.ts';
import { api, dataPath } from '../../lib/api.ts';
import { recordHref } from '../../lib/routes.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../lib/idempotency.ts';
import type { RecordRow } from '../../types/erp.ts';
import { einvoiceTimestamp, useEInvoiceWorkbenchData } from './hooks/useEInvoiceWorkbenchData.ts';
import { useEInvoiceWorkbenchWorkflow } from './hooks/useEInvoiceWorkbenchWorkflow.ts';

const formatDateTime = (value: string): string => value ? fmtDateTime(value) : '—';
const statusTone = (status: string): string =>
  status === 'issued' || status === 'replaced' || status === 'adjusted' || status === 'cancelled' ? 'success' : status === 'failed' ? 'danger' : status === 'withdrawn' ? 'muted' : 'warning';

type ReplacementLine = Record<string, unknown> & {
  item_code: string;
  item_name: string;
  unit: string;
  quantity: string;
  unit_price: string;
  tax_rate: string;
  tax_amount: string;
};

interface ReplacementDraft {
  source: Record<string, unknown>;
  buyer: Record<string, string>;
  lines: ReplacementLine[];
}

const buyerFields: Array<[string, string]> = [
  ['name', 'Tên người mua *'], ['legal_name', 'Tên pháp lý'], ['tax_code', 'Mã số thuế'],
  ['address', 'Địa chỉ'], ['email', 'Email'], ['phone', 'Điện thoại'],
];

function makeReplacementDraft(row: RecordRow): ReplacementDraft {
  const source = row.request_payload && typeof row.request_payload === 'object'
    ? row.request_payload as Record<string, unknown>
    : {};
  const sourceBuyer = source.buyer && typeof source.buyer === 'object'
    ? source.buyer as Record<string, unknown>
    : {};
  const buyer = Object.fromEntries(['type', ...buyerFields.map(([key]) => key)].map((key) => [
    key,
    String(sourceBuyer[key] ?? (key === 'type' ? 'company' : '')),
  ]));
  const sourceLines = Array.isArray(source.lines) ? source.lines : Array.isArray(source.items) ? source.items : [];
  const lines: ReplacementLine[] = sourceLines.map((entry) => {
    const line = entry && typeof entry === 'object' ? entry as Record<string, unknown> : {};
    return {
      ...line,
      item_code: String(line.item_code ?? line.sku ?? ''),
      item_name: String(line.item_name ?? line.name ?? line.description ?? ''),
      unit: String(line.unit ?? ''),
      quantity: String(line.quantity ?? line.qty ?? ''),
      unit_price: String(line.unit_price ?? line.price ?? ''),
      tax_rate: String(line.tax_rate ?? ''),
      tax_amount: String(line.tax_amount ?? ''),
    };
  });
  return { source, buyer, lines };
}

function replacementPayload(draft: ReplacementDraft): Record<string, unknown> {
  return {
    ...draft.source,
    buyer: { ...draft.buyer },
    lines: draft.lines.map((line) => {
      const output = { ...line } as Record<string, unknown>;
      for (const key of ['quantity', 'unit_price', 'tax_rate', 'tax_amount']) {
        const value = String(output[key] ?? '').trim();
        if (!value) delete output[key];
        else if (Number.isFinite(Number(value))) output[key] = Number(value);
      }
      return output;
    }),
  };
}

function canEditReplacement(row: RecordRow): boolean {
  const response = row.provider_response;
  const emptyResponse = !response || (typeof response === 'object' && Object.keys(response).length === 0);
  return row.operation === 'replace'
    && row.status === 'failed'
    && !row.provider_reference
    && emptyResponse;
}

function EInvoiceReplacementEditor({
  row,
  busy,
  onCancel,
  onSubmit,
}: {
  row: RecordRow;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (payload: Record<string, unknown>, reason: string) => void;
}) {
  const [draft, setDraft] = useState(() => makeReplacementDraft(row));
  const [reason, setReason] = useState(() => String(row.correction_reason || ''));
  const setBuyer = (field: string, value: string) => setDraft((current) => ({
    ...current,
    buyer: { ...current.buyer, [field]: value },
  }));
  const setLine = (index: number, field: string, value: string) => setDraft((current) => ({
    ...current,
    lines: current.lines.map((line, lineIndex) => lineIndex === index ? { ...line, [field]: value } : line),
  }));
  return <form className="form-grid u-mt-16" onSubmit={(event) => {
    event.preventDefault();
    if (draft.lines.length > 0) onSubmit(replacementPayload(draft), reason.trim());
  }}>
    <div className="full"><h3>{uiText('Thông tin người mua trên hóa đơn thay thế')}</h3><p className="small muted">{uiText('Kiểm tra lại thông tin người mua và toàn bộ dòng hàng trước khi gửi.')}</p></div>
    <label className="field"><span className="label">{uiText('Loại người mua')}</span><select className="input" value={draft.buyer.type || 'company'} onChange={(event) => setBuyer('type', event.target.value)}><option value="company">{uiText('Doanh nghiệp')}</option><option value="personal">{uiText('Cá nhân')}</option></select></label>
    {buyerFields.map(([field, label]) => <label className="field" key={field}><span className="label">{uiText(label)}</span><input className="input" required={field === 'name'} value={draft.buyer[field] || ''} onChange={(event) => setBuyer(field, event.target.value)}/></label>)}
    <div className="full row wrap"><h3>{uiText('Dòng hàng hóa / dịch vụ')}</h3><span className="grow"/><button className="btn btn-secondary btn-sm" type="button" onClick={() => setDraft((current) => ({ ...current, lines: [...current.lines, { item_code: '', item_name: '', unit: '', quantity: '1', unit_price: '0', tax_rate: '10', tax_amount: '' }] }))}>{uiText('Thêm dòng')}</button></div>
    {draft.lines.map((line, index) => <fieldset className="full card card-pad" key={index}><legend>{uiText('Dòng')} {index + 1}</legend><div className="form-grid">
      {([['item_code', 'Mã hàng *'], ['item_name', 'Tên hàng *'], ['unit', 'Đơn vị *'], ['quantity', 'Số lượng *'], ['unit_price', 'Đơn giá *'], ['tax_rate', 'Thuế suất *'], ['tax_amount', 'Tiền thuế'] ] as Array<[keyof ReplacementLine, string]>).map(([field, label]) => <label className="field" key={field}><span className="label">{uiText(label)}</span><input className="input" required={field !== 'tax_amount'} type={['quantity', 'unit_price', 'tax_rate', 'tax_amount'].includes(field) ? 'number' : 'text'} min={field === 'quantity' ? '0.000001' : field === 'unit_price' || field === 'tax_amount' ? '0' : undefined} step="any" value={line[field] as string} onChange={(event) => setLine(index, field, event.target.value)}/></label>)}
      <div className="row full"><span className="grow"/><button className="btn btn-ghost btn-sm" type="button" disabled={draft.lines.length <= 1} onClick={() => setDraft((current) => ({ ...current, lines: current.lines.filter((_, lineIndex) => lineIndex !== index) }))}>{uiText('Xóa dòng')}</button></div>
    </div></fieldset>)}
    <label className="field full"><span className="label">{uiText('Lý do thay thế *')}</span><textarea className="input" rows={2} maxLength={255} minLength={5} required value={reason} onChange={(event) => setReason(event.target.value)} placeholder={uiText('Nhập lý do thay thế hóa đơn.')}/></label>
    <div className="row full"><span className="small muted">{uiText('Hóa đơn thay thế gửi toàn bộ nội dung đã sửa. Khi SePay xác nhận phát hành, hóa đơn gốc sẽ được đánh dấu đã thay thế.')}</span><span className="grow"/><button className="btn btn-ghost" type="button" disabled={busy} onClick={onCancel}>{uiText('Đóng')}</button><button className="btn btn-primary" disabled={busy || !draft.lines.length || !reason.trim()}>{uiText('Gửi yêu cầu thay thế')}</button></div>
  </form>;
}

type AdjustmentType = 'increase' | 'decrease' | 'combined' | 'info';

interface AdjustmentLine {
  item_code: string;
  item_name: string;
  unit: string;
  quantity: string;
  unit_price: string;
  amount: string;
  tax_rate: string;
  tax_amount: string;
}

interface AdjustmentDraft {
  buyer: Record<string, string>;
  lines: AdjustmentLine[];
}

const adjustmentTypes: Array<[AdjustmentType, string]> = [
  ['increase', 'Điều chỉnh tăng'], ['decrease', 'Điều chỉnh giảm'],
  ['combined', 'Điều chỉnh tăng giảm'], ['info', 'Điều chỉnh thông tin'],
];

function adjustmentLine(line?: Record<string, unknown>): AdjustmentLine {
  return {
    item_code: String(line?.item_code ?? ''),
    item_name: String(line?.item_name ?? line?.description ?? ''),
    unit: String(line?.unit ?? ''),
    quantity: String(line?.quantity ?? '1'),
    unit_price: String(line?.unit_price ?? ''),
    amount: String(line?.amount ?? ''),
    tax_rate: String(line?.tax_rate ?? ''),
    tax_amount: String(line?.tax_amount ?? ''),
  };
}

function makeAdjustmentDraft(row: RecordRow, type: AdjustmentType): AdjustmentDraft {
  const source = row.request_payload && typeof row.request_payload === 'object'
    ? row.request_payload as Record<string, unknown>
    : {};
  const sourceBuyer = source.buyer && typeof source.buyer === 'object'
    ? source.buyer as Record<string, unknown>
    : {};
  const buyer = Object.fromEntries(['type', ...buyerFields.map(([key]) => key)].map((key) => [
    key,
    String(sourceBuyer[key] ?? (key === 'type' ? 'company' : '')),
  ]));
  const sourceItems = row.operation === 'adjust' && Array.isArray(source.items) ? source.items : [];
  const lines = sourceItems.map((entry) => adjustmentLine(entry && typeof entry === 'object' ? entry as Record<string, unknown> : {}));
  return {
    buyer,
    lines: lines.length ? lines : [adjustmentLine(type === 'info' ? { quantity: '' } : undefined)],
  };
}

function adjustmentPayload(draft: AdjustmentDraft, type: AdjustmentType): Record<string, unknown> {
  const items = draft.lines.map((line) => {
    if (type === 'info') return { item_name: line.item_name };
    const output: Record<string, unknown> = {
      item_code: line.item_code,
      item_name: line.item_name,
      unit: line.unit,
    };
    const amount = line.amount.trim();
    if (amount) output.amount = Number(amount);
    for (const key of ['quantity', 'unit_price', 'tax_rate', 'tax_amount'] as const) {
      const value = line[key].trim();
      if (value && !(amount && (key === 'quantity' || key === 'unit_price'))) output[key] = Number(value);
    }
    return output;
  });
  return { items, ...(type === 'info' ? { buyer: { ...draft.buyer } } : {}) };
}

function canEditAdjustment(row: RecordRow): boolean {
  const response = row.provider_response;
  const emptyResponse = !response || (typeof response === 'object' && Object.keys(response).length === 0);
  return row.operation === 'adjust'
    && row.status === 'failed'
    && !row.provider_reference
    && emptyResponse;
}

function EInvoiceAdjustmentEditor({
  row,
  busy,
  onCancel,
  onSubmit,
}: {
  row: RecordRow;
  busy: boolean;
  onCancel: () => void;
  onSubmit: (payload: Record<string, unknown>, type: AdjustmentType, reason: string) => void;
}) {
  const initialType = (['increase', 'decrease', 'combined', 'info'] as string[]).includes(String(row.adjustment_type))
    ? row.adjustment_type as AdjustmentType
    : 'increase';
  const [type, setType] = useState<AdjustmentType>(initialType);
  const [draft, setDraft] = useState(() => makeAdjustmentDraft(row, initialType));
  const [reason, setReason] = useState(() => String(row.correction_reason || ''));
  const isInfo = type === 'info';
  const validMoneyLines = draft.lines.every((line) =>
    line.item_code.trim()
    && line.item_name.trim()
    && (line.amount.trim() || (line.unit.trim() && line.quantity.trim() && line.unit_price.trim())),
  );
  const setBuyer = (field: string, value: string) => setDraft((current) => ({
    ...current,
    buyer: { ...current.buyer, [field]: value },
  }));
  const setLine = (index: number, field: keyof AdjustmentLine, value: string) => setDraft((current) => ({
    ...current,
    lines: current.lines.map((line, lineIndex) => lineIndex === index ? { ...line, [field]: value } : line),
  }));
  return <form className="form-grid u-mt-16" onSubmit={(event) => {
    event.preventDefault();
    if (draft.lines.length > 0 && (isInfo || validMoneyLines)) onSubmit(adjustmentPayload(draft, type), type, reason.trim());
  }}>
    <div className="full"><h3>{uiText('Lập hóa đơn điều chỉnh')}</h3><p className="small muted">{uiText('Nhập phần chênh lệch cần điều chỉnh. Hóa đơn gốc được giữ nguyên; SePay cấp một hóa đơn điều chỉnh riêng.')}</p></div>
    <label className="field full"><span className="label">{uiText('Loại điều chỉnh')}</span><select className="input" value={type} onChange={(event) => {
      const next = event.target.value as AdjustmentType;
      setType(next);
      setDraft((current) => ({ ...current, lines: current.lines.length ? current.lines : [adjustmentLine()] }));
    }}>{adjustmentTypes.map(([value, label]) => <option key={value} value={value}>{uiText(label)}</option>)}</select></label>
    {isInfo && <>
      <div className="full"><h3>{uiText('Thông tin người mua đã sửa')}</h3></div>
      <label className="field"><span className="label">{uiText('Loại người mua')}</span><select className="input" value={draft.buyer.type || 'company'} onChange={(event) => setBuyer('type', event.target.value)}><option value="company">{uiText('Doanh nghiệp')}</option><option value="personal">{uiText('Cá nhân')}</option></select></label>
      {buyerFields.map(([field, label]) => <label className="field" key={field}><span className="label">{uiText(label)}</span><input className="input" required={field === 'name'} value={draft.buyer[field] || ''} onChange={(event) => setBuyer(field, event.target.value)}/></label>)}
    </>}
    <div className="full row wrap"><h3>{uiText(isInfo ? 'Nội dung thông tin cần sửa' : 'Các dòng chênh lệch')}</h3><span className="grow"/><button className="btn btn-secondary btn-sm" type="button" onClick={() => setDraft((current) => ({ ...current, lines: [...current.lines, adjustmentLine()] }))}>{uiText('Thêm dòng')}</button></div>
    {draft.lines.map((line, index) => <fieldset className="full card card-pad" key={index}><legend>{uiText('Dòng')} {index + 1}</legend><div className="form-grid">
      {isInfo
        ? <label className="field full"><span className="label">{uiText('Thông tin cần sửa *')}</span><input className="input" required value={line.item_name} onChange={(event) => setLine(index, 'item_name', event.target.value)}/></label>
        : ([['item_code', 'Mã hàng *'], ['item_name', 'Tên hàng *'], ['amount', 'Thành tiền chênh lệch'], ['unit', 'Đơn vị'], ['quantity', 'Số lượng'], ['unit_price', 'Đơn giá chênh lệch'], ['tax_rate', 'Thuế suất'], ['tax_amount', 'Tiền thuế chênh lệch']] as Array<[keyof AdjustmentLine, string]>).map(([field, label]) => <label className="field" key={field}><span className="label">{uiText(label)}</span><input className="input" required={field === 'item_code' || field === 'item_name'} type={['amount', 'quantity', 'unit_price', 'tax_rate', 'tax_amount'].includes(field) ? 'number' : 'text'} min={field === 'quantity' ? '0.000001' : undefined} step={field === 'tax_amount' ? '1' : 'any'} value={line[field]} onChange={(event) => setLine(index, field, event.target.value)}/></label>)}
      <div className="row full"><span className="grow"/><button className="btn btn-ghost btn-sm" type="button" disabled={draft.lines.length <= 1} onClick={() => setDraft((current) => ({ ...current, lines: current.lines.filter((_, lineIndex) => lineIndex !== index) }))}>{uiText('Xóa dòng')}</button></div>
    </div></fieldset>)}
    <label className="field full"><span className="label">{uiText('Lý do sửa sai hóa đơn *')}</span><textarea className="input" rows={2} maxLength={255} minLength={5} required value={reason} onChange={(event) => setReason(event.target.value)} placeholder={uiText('Nhập lý do điều chỉnh hóa đơn.')}/></label>
    <div className="row full"><span className="small muted">{uiText(isInfo ? 'Điều chỉnh thông tin chỉ gửi thông tin người mua và các dòng ghi chú.' : 'Nhập giá trị chênh lệch; kiểu tăng, giảm hoặc tăng giảm xác định hướng điều chỉnh.')}{!isInfo && <span> {uiText('Mỗi dòng có thể nhập thành tiền hoặc số lượng, đơn vị và đơn giá.')}</span>}</span><span className="grow"/><button className="btn btn-ghost" type="button" disabled={busy} onClick={onCancel}>{uiText('Đóng')}</button><button className="btn btn-primary" disabled={busy || !draft.lines.length || !reason.trim() || (!isInfo && !validMoneyLines)}>{uiText('Gửi yêu cầu điều chỉnh')}</button></div>
  </form>;
}

interface AttemptHistoryEntry {
  attempt?: number;
  operation?: string;
  error?: string;
}

export default function EInvoiceWorkbenchPage() {
  useDocumentTitle(`${uiText('Hóa đơn điện tử')} · OSP Suite`);
  const { rows, invoices, loading, error: loadError, setError: setLoadError, load } = useEInvoiceWorkbenchData();
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [replacementEditorId, setReplacementEditorId] = useState('');
  const [replacementEditMode, setReplacementEditMode] = useState(false);
  const [adjustmentEditorId, setAdjustmentEditorId] = useState('');
  const [adjustmentEditMode, setAdjustmentEditMode] = useState(false);
  const workflow = useEInvoiceWorkbenchWorkflow({ load, clearLoadError: () => setLoadError('') });
  const { reason, setReason, busy, error: workflowError, notice, run, requestCancellation } = workflow;
  const error = loadError || workflowError;
  useEffect(() => { setSelectedId((current) => current && rows.some((row) => row.id === current) ? current : rows[0]?.id || ''); }, [rows]);
  const counts = useMemo(() => rows.reduce<Record<string, number>>((result, row) => {
    result.all += 1;
    const statusKey = row.status || '';
    result[statusKey] = (result[statusKey] || 0) + 1;
    return result;
  }, { all: 0 }), [rows]);
  const visibleRows = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase(uiLocale);
    return rows.filter((row) => {
      if (filter !== 'all' && row.status !== filter) return false;
      if (!needle) return true;
      const source = invoices.get(row.invoice);
      return [row.number, row.serial, row.provider, row.provider_reference, row.provider_error, row.correction_reason, source?.number, row.invoice]
        .some((value) => String(value || '').toLocaleLowerCase(uiLocale).includes(needle));
    });
  }, [rows, invoices, filter, search]);
  const selected = rows.find((row) => row.id === selectedId);
  const selectedInvoice = selected ? invoices.get(selected.invoice) : null;
  const selectedProviderIsSepay = selected?.provider?.trim().toLowerCase() === 'sepay';
  const enabled = app.meta?.modules?.some((module) => module.id === 'einvoice');
  const filterOptions: Array<[string, string]> = [
    ['all', 'Tất cả'], ['pending', 'Chờ phát hành'], ['failed', 'Lỗi'],
    ['issued', 'Đã phát hành'], ['replaced', 'Đã thay thế'], ['adjusted', 'Đã điều chỉnh'], ['cancellation_pending', 'Chờ hủy'], ['cancelled', 'Đã hủy'], ['withdrawn', 'Đã rút'],
  ];
  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Hóa đơn điện tử')}</h1><p className="sub">{uiText('Theo dõi yêu cầu phát hành từ hóa đơn kế toán đã ghi sổ, xử lý lỗi provider và lưu dấu vết hủy theo từng ngành hàng.')}</p></div><button className="btn btn-secondary" type="button" disabled={loading || Boolean(busy)} onClick={load}>{uiText('Làm mới')}</button></div>
    {error && <div className="alert danger" role="alert">{uiText(error)}</div>}{notice && <div className="alert success" role="status">{uiText(notice)}</div>}
    {!enabled && <div className="alert warning" role="status">{uiText('Module hóa đơn điện tử hiện không nằm trong gói ngành của tenant.')}</div>}
    <div className="stats u-mb-16" >
      {filterOptions.map(([key, label]) => <button key={key} className={`card stat einvoice-filter${filter === key ? ' is-active' : ''}`} type="button" onClick={() => setFilter(key)} aria-pressed={filter === key}><span className="stat-label">{uiText(label)}</span><strong className="stat-value">{counts[key] || 0}</strong></button>)}
    </div>
    <section className="card card-pad">
      <div className="row wrap u-mb-12" ><h2>{uiText('Hàng đợi phát hành')}</h2><span className="grow"/><input className="input u-max-w-340" aria-label={uiText('Tìm hóa đơn điện tử')} placeholder={uiText('Tìm số hóa đơn, provider, lỗi…')} value={search} onChange={(event) => setSearch(event.target.value)}/></div>
      {loading ? <div className="skeleton" data-h="row"/> : !visibleRows.length ? <div className="empty">{rows.length ? uiText('Không có yêu cầu phù hợp bộ lọc.') : uiText('Chưa có yêu cầu. Hệ thống tạo yêu cầu sau khi hóa đơn kế toán được ghi sổ.')}</div> : <div className="table-wrap"><table className="table"><thead><tr><th>{uiText('Hóa đơn điện tử')}</th><th>{uiText('Hóa đơn kế toán')}</th><th>{uiText('Provider')}</th><th>{uiText('Trạng thái')}</th><th>{uiText('Lần thử / cập nhật')}</th><th>{uiText('Thao tác')}</th></tr></thead><tbody>{visibleRows.map((row) => {
        const invoice = invoices.get(row.invoice);
        const retryAction = row.operation === 'cancel' ? 'retry_cancellation' : row.operation === 'replace' ? 'retry_replacement' : row.operation === 'adjust' ? 'retry_adjustment' : 'retry';
        return <tr {...selectableTableRowProps} key={row.id} className={`einvoice-row${selectedId === row.id ? ' selected' : ''}`} aria-selected={selectedId === row.id} onClick={() => setSelectedId(row.id)}>
          <td><strong>{row.operation === 'replace' ? `${uiText('Thay thế')} · ` : row.operation === 'adjust' ? `${uiText('Điều chỉnh')} · ` : ''}{row.number || row.serial || `${uiText('Yêu cầu')} ${String(row.id).slice(0, 8)}`}</strong><div className="small muted">{row.lookup_code ? `${uiText('Mã tra cứu')} ${row.lookup_code}` : row.provider_reference || uiText('Chưa có mã từ nhà cung cấp')}</div>{(row.operation === 'replace' || row.operation === 'adjust') && <div className="small muted">{uiText(row.operation === 'replace' ? 'Thay thế yêu cầu' : 'Điều chỉnh cho hóa đơn')} #{String(row.original_einvoice || '').slice(0, 8)}</div>}</td>
          <td>{invoice ? <a href={recordHref('accounting.invoice', invoice.id)} onClick={(event) => event.stopPropagation()}>{invoice.number || String(invoice.id).slice(0, 8)}</a> : <span className="small muted">{row.invoice ? `#${String(row.invoice).slice(0, 8)}` : '—'}</span>}{invoice?.party && <div className="small muted">{uiText('Đối tác')} #{String(invoice.party).slice(0, 8)}</div>}</td>
          <td>{row.provider || uiText('Chưa cấu hình')}{row.serial && <div className="small muted">{uiText('Ký hiệu')} {row.serial}</div>}</td>
          <td><span className={`badge ${statusTone(row.status || '')}`}>{statusLabel(row.status || '')}</span>{row.retry_at && <div className="small muted">{uiText('Tự thử lại')} {formatDateTime(row.retry_at)}</div>}{row.provider_error && <div className="small error-text" title={row.provider_error}>{String(row.provider_error).slice(0, 90)}</div>}</td>
          <td>{Number(row.attempts || 0)} {uiText('lần')}<div className="small muted">{formatDateTime(einvoiceTimestamp(row))}</div></td>
          <td onClick={(event) => event.stopPropagation()}><div className="row wrap">
            {row.status === 'failed' && !(row.operation === 'adjust' && row.provider_reference) && can(`einvoice.einvoice.${retryAction}`) && <button className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => run(row, retryAction, uiText('Đã đưa yêu cầu vào hàng đợi thử lại.'))}>{uiText('Thử lại')}</button>}
            {row.status === 'pending' && Number(row.attempts || 0) === 0 && can('einvoice.einvoice.withdrawn') && <button className="btn btn-ghost btn-sm" disabled={Boolean(busy)} onClick={() => run(row, 'withdrawn', uiText('Đã rút yêu cầu phát hành chưa gửi đến nhà cung cấp.'))}>{uiText('Rút yêu cầu')}</button>}
            {row.status === 'issued' && row.provider?.trim().toLowerCase() !== 'sepay' && can('einvoice.einvoice.cancel_requested') && can('einvoice.einvoice.update') && <button className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => { setSelectedId(row.id); setReason(row.cancellation_reason || ''); document.getElementById('einvoice-cancellation-reason')?.focus(); }}>{uiText('Yêu cầu hủy')}</button>}
            {row.status === 'issued' && (row.operation === 'issue' || row.operation === 'replace') && row.provider?.trim().toLowerCase() === 'sepay' && can('einvoice.einvoice.replace') && <button className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => { setSelectedId(row.id); setReplacementEditorId(row.id); setReplacementEditMode(false); }}>{uiText('Lập hóa đơn thay thế')}</button>}
            {row.operation === 'issue' && (row.status === 'issued' || row.status === 'adjusted') && row.provider?.trim().toLowerCase() === 'sepay' && can('einvoice.einvoice.adjust') && <button className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => { setSelectedId(row.id); setAdjustmentEditorId(row.id); setAdjustmentEditMode(false); }}>{uiText('Lập hóa đơn điều chỉnh')}</button>}
            {canEditReplacement(row) && can('einvoice.einvoice.update') && <button className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => { setSelectedId(row.id); setReplacementEditorId(row.id); setReplacementEditMode(true); }}>{uiText('Sửa yêu cầu thay thế')}</button>}
            {canEditAdjustment(row) && can('einvoice.einvoice.update') && <button className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => { setSelectedId(row.id); setAdjustmentEditorId(row.id); setAdjustmentEditMode(true); }}>{uiText('Sửa yêu cầu điều chỉnh')}</button>}
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setSelectedId(row.id)}>{uiText('Chi tiết')}</button>
          </div></td>
        </tr>;
      })}</tbody></table></div>}
    </section>
    {selected && <section className="card card-pad u-mt-16" >
      <div className="row wrap"><div><h2>{uiText('Chi tiết yêu cầu')}</h2><p className="small muted">{uiText('Mã yêu cầu:')} {selected.id}</p></div><span className="grow"/><span className={`badge ${statusTone(selected.status || '')}`}>{statusLabel(selected.status || '')}</span></div>
      <div className="form-grid">
        <div><span className="label">{uiText('Hóa đơn nguồn')}</span><p>{selectedInvoice ? <a href={recordHref('accounting.invoice', selectedInvoice.id)}>{selectedInvoice.number || selectedInvoice.id}</a> : selected.invoice || '—'}</p></div>
        {selected.original_einvoice && <div><span className="label">{uiText('Hóa đơn điện tử gốc')}</span><p>{rows.find((row) => row.id === selected.original_einvoice)?.number || String(selected.original_einvoice).slice(0, 8)}</p><button className="btn btn-ghost btn-sm" type="button" onClick={() => setSelectedId(String(selected.original_einvoice))}>{uiText('Mở hóa đơn gốc')}</button></div>}
        <div><span className="label">{uiText('Nhà cung cấp')}</span><p>{selected.provider || uiText('Chưa phát hành')}{selected.provider_reference ? ` · ${selected.provider_reference}` : ''}</p></div>
        <div><span className="label">{uiText('Số hóa đơn / ký hiệu')}</span><p>{[selected.number, selected.serial].filter(Boolean).join(' · ') || uiText('Chưa được cấp')}</p></div>
        <div><span className="label">{uiText('Mã tra cứu')}</span><p>{selected.lookup_code || '—'}</p></div>
        <div><span className="label">{uiText('Số lần gọi provider')}</span><p>{Number(selected.attempts || 0)}</p></div>
        <div><span className="label">{uiText('Cập nhật gần nhất')}</span><p>{formatDateTime(einvoiceTimestamp(selected))}</p></div>
        {selected.retry_at && <div><span className="label">{uiText('Lần thử tự động tiếp theo')}</span><p>{formatDateTime(selected.retry_at)}</p></div>}
        {selected.provider_error && <div className="full"><span className="label">{uiText('Lỗi gần nhất')}</span><div className="alert danger">{selected.provider_error}</div></div>}
        {selected.cancellation_reason && <div className="full"><span className="label">{uiText('Lý do hủy')}</span><p>{selected.cancellation_reason}</p></div>}
        {selected.correction_reason && <div className="full"><span className="label">{uiText(selected.operation === 'adjust' ? 'Lý do điều chỉnh' : 'Lý do thay thế')}</span><p>{selected.correction_reason}</p></div>}
        {selected.adjustment_type && <div><span className="label">{uiText('Loại điều chỉnh')}</span><p>{uiText(adjustmentTypes.find(([value]) => value === selected.adjustment_type)?.[1] || String(selected.adjustment_type))}</p></div>}
      </div>
      {selected.operation === 'issue' && selectedProviderIsSepay && (selected.status === 'issued' || selected.status === 'adjusted') && <div className="alert warning u-mt-16" role="status">{uiText(selected.status === 'adjusted' ? 'Hóa đơn này đã được điều chỉnh; SePay chỉ cho phép điều chỉnh tiếp, không thể chuyển sang thay thế.' : 'SePay không hỗ trợ hủy hóa đơn đã phát hành qua API. Có thể lập hóa đơn điều chỉnh phần chênh lệch hoặc thay thế toàn bộ; phương thức sửa sai đầu tiên sẽ khóa lựa chọn sau.')}</div>}
      {selected.operation === 'adjust' && selected.status === 'failed' && selected.provider_reference && <div className="alert warning u-mt-16" role="status">{uiText('SePay đã xử lý yêu cầu này nhưng từ chối phát hành. Hãy mở hóa đơn gốc để lập yêu cầu điều chỉnh mới với mã tham chiếu tiếp theo.')}</div>}
      {replacementEditorId === selected.id && selectedProviderIsSepay && (((selected.operation === 'issue' || selected.operation === 'replace') && selected.status === 'issued' && can('einvoice.einvoice.replace')) || (canEditReplacement(selected) && can('einvoice.einvoice.update'))) && <EInvoiceReplacementEditor key={selected.id} row={selected} busy={Boolean(busy)} onCancel={() => setReplacementEditorId('')} onSubmit={(payload, correctionReason) => {
        void run(selected, 'replace', uiText('Đã đưa yêu cầu thay thế vào hàng đợi xử lý.'), async () => {
          await api(dataPath('einvoice.einvoice', selected.id, 'replace'), { method: replacementEditMode ? 'PATCH' : 'POST', body: { correction_reason: correctionReason, request_payload: payload } });
          setReplacementEditorId('');
          setReplacementEditMode(false);
        });
      }}/ >}
      {adjustmentEditorId === selected.id && selectedProviderIsSepay && (((selected.operation === 'issue' && (selected.status === 'issued' || selected.status === 'adjusted')) && can('einvoice.einvoice.adjust')) || (canEditAdjustment(selected) && can('einvoice.einvoice.update'))) && <EInvoiceAdjustmentEditor key={`adjust:${selected.id}`} row={selected} busy={Boolean(busy)} onCancel={() => setAdjustmentEditorId('')} onSubmit={(payload, adjustmentType, correctionReason) => {
        void run(selected, 'adjust', uiText('Đã đưa yêu cầu điều chỉnh vào hàng đợi xử lý.'), async () => {
          const body = { adjustment_type: adjustmentType, correction_reason: correctionReason, request_payload: payload };
          const scope = `einvoice.adjust:${selected.id}`;
          const request = getPersistentIdempotencyRequest(scope, JSON.stringify(body));
          await api(dataPath('einvoice.einvoice', selected.id, 'adjust'), {
            method: adjustmentEditMode ? 'PATCH' : 'POST',
            body,
            ...(!adjustmentEditMode ? { headers: { 'Idempotency-Key': request.key } } : {}),
          });
          if (!adjustmentEditMode) clearPersistentIdempotencyRequest(scope, request.fingerprint);
          setAdjustmentEditorId('');
          setAdjustmentEditMode(false);
        });
      }}/ >}
      {selected.status === 'issued' && !selectedProviderIsSepay && can('einvoice.einvoice.cancel_requested') && can('einvoice.einvoice.update') && <form className="form-grid u-mt-16" onSubmit={(event) => { event.preventDefault(); requestCancellation(selected); }}>
        <label className="field full"><span className="label">{uiText('Lý do yêu cầu hủy *')}</span><textarea id="einvoice-cancellation-reason" className="input" rows={3} maxLength={2000} required value={reason} onChange={(event) => setReason(event.target.value)} placeholder={uiText('Nêu lý do nghiệp vụ để gửi đến nhà cung cấp hóa đơn điện tử.')}/></label>
        <div className="row full"><span className="small muted">{uiText('Yêu cầu chỉ chuyển sang đã hủy sau khi provider xác nhận.')}</span><span className="grow"/><button className="btn btn-secondary" disabled={Boolean(busy) || !reason.trim()}>{uiText('Gửi yêu cầu hủy')}</button></div>
      </form>}
      {(selected.provider_response || selected.cancellation_response) && <details className="u-mt-16"><summary>{uiText('Phản hồi nhà cung cấp')}</summary><pre className="code-block u-pre-wrap-break-words" >{JSON.stringify({ issuance: selected.provider_response, cancellation: selected.cancellation_response }, null, 2)}</pre></details>}
      {Array.isArray(selected.attempt_history) && selected.attempt_history.length > 0 && <details className="u-mt-12"><summary>{uiText('Lịch sử lần thử')} ({selected.attempt_history.length})</summary><ol>{(selected.attempt_history as AttemptHistoryEntry[]).map((attempt, index) => <li key={`${attempt.attempt || index}:${index}`}><strong>{uiText('Lần')} {attempt.attempt || index + 1}</strong> · {uiText(attempt.operation === 'cancel' ? 'Hủy' : attempt.operation === 'replace' ? 'Thay thế' : attempt.operation === 'adjust' ? 'Điều chỉnh' : 'Phát hành')} · {attempt.error || uiText('Không có chi tiết lỗi')}</li>)}</ol></details>}
    </section>}
    <p className="small muted u-mt-12" >{uiText('Worker chỉ xử lý yêu cầu khi máy chủ đã cấu hình HTTPS provider. Hợp đồng REST chung cần được ánh xạ và xác nhận với nhà cung cấp thực tế trước khi dùng phát hành chính thức.')}</p>
  </div>;
}
