import { selectableTableRowProps } from '../../../lib/accessibility.ts';
import { recordHref } from '../../../lib/routes.ts';
import { entityLabel, fieldLabelOf, recordLabel } from '../../../lib/state.ts';
import { fmtDate, fmtDateTime, fmtMoney, fmtNumber, statusLabel, tone, uiText } from '../../../lib/i18n.ts';
import type { DecimalLike, EntityDef, EntityField, RecordRow } from '../../../types/erp.ts';
import type { RefMaps } from '../hooks/useEntityListWorkflow.ts';

interface FieldValueProps {
  field: EntityField;
  record: RecordRow;
  definition: EntityDef;
  refs: RefMaps;
}

function FieldValue({ field, record, definition, refs }: FieldValueProps) {
  const value = record[field.name];
  if (value == null || value === '') return <span className="faint">—</span>;
  if (field.type === 'money') {
    const currencyId = record.currency;
    const currency = currencyId ? refs['master-data.currency']?.get(String(currencyId)) : undefined;
    return <span className="num">{fmtMoney(value as DecimalLike, typeof currency?.code === 'string' ? currency.code : undefined)}</span>;
  }
  if (field.type === 'number') return <span className="num">{fmtNumber(value as DecimalLike)}</span>;
  if (field.type === 'date') return fmtDate(String(value));
  if (field.type === 'datetime') return fmtDateTime(String(value));
  if (field.type === 'bool') return <span className={`badge plain ${value ? 'success' : ''}`}>{uiText(value ? 'Có' : 'Không')}</span>;
  if (field.type === 'enum') {
    const label = statusLabel(String(value));
    return field.name === 'status' || definition.states?.field === field.name
      ? <span className={`badge ${tone(String(value))}`}>{label}</span>
      : label;
  }
  if (field.type === 'ref') {
    const refName = field.ref || '';
    const refId = String(value);
    const target = refs[refName]?.get(refId);
    const targetName = target ? recordLabel(refName, target) : `#${refId.slice(0, 8)}`;
    return <a href={recordHref(refName, refId)} onClick={(event) => event.stopPropagation()}>{targetName}</a>;
  }
  if (field.type === 'json') return Array.isArray(value) ? `${value.length} ${uiText('dòng')}` : '{…}';
  if (field.type === 'text') {
    const text = String(value);
    return text.length > 80 ? `${text.slice(0, 80)}…` : text;
  }
  return String(value);
}

export interface EntityRecordsTableProps {
  qname: string;
  definition: EntityDef;
  columns: EntityField[];
  rows: RecordRow[];
  refs: RefMaps;
  selectable: boolean;
  selectedIds: Set<string>;
  allRowsSelected: boolean;
  busy: boolean;
  onTogglePage: () => void;
  onToggleRow: (id: string) => void;
  onOpenRecord: (record: RecordRow) => void;
}

export default function EntityRecordsTable({
  qname,
  definition,
  columns,
  rows,
  refs,
  selectable,
  selectedIds,
  allRowsSelected,
  busy,
  onTogglePage,
  onToggleRow,
  onOpenRecord,
}: EntityRecordsTableProps) {
  return <div className="table-wrap">
    <table className="table">
      <caption className="sr-only">{uiText('Danh sách')} {uiText(entityLabel(qname)).toLowerCase()}</caption>
      <thead><tr>
        {selectable && <th scope="col"><input className="bulk-select" type="checkbox" aria-label={uiText('Chọn tất cả bản ghi trên trang')} checked={allRowsSelected} disabled={busy} onChange={onTogglePage} /></th>}
        {columns.map((field) => <th key={field.name} scope="col" className={['money', 'number'].includes(field.type) ? 'right' : ''}>{uiText(fieldLabelOf(qname, field.name))}</th>)}
        {columns.length === 0 && <th scope="col">{uiText('Mở bản ghi')}</th>}
      </tr></thead>
      <tbody>{rows.map((record) => <tr key={record.id} className="clickable" {...selectableTableRowProps} onClick={() => onOpenRecord(record)}>
        {selectable && <td><input className="bulk-select" type="checkbox" aria-label={`${uiText('Chọn')} ${uiText(recordLabel(qname, record))}`} checked={selectedIds.has(record.id)} disabled={busy} onClick={(event) => event.stopPropagation()} onChange={() => onToggleRow(record.id)} /></td>}
        {columns.length === 0 && <td><a href={recordHref(qname, record.id)} aria-label={`${uiText('Mở bản ghi')} ${record.id}`} onClick={(event) => event.stopPropagation()}>{String(record.id).slice(0, 8)}</a></td>}
        {columns.map((field, index) => <td key={field.name} className={['money', 'number'].includes(field.type) ? 'right' : ''}>
          {index === 0 && field.type !== 'ref'
            ? <a href={recordHref(qname, record.id)} onClick={(event) => event.stopPropagation()}><FieldValue field={field} record={record} definition={definition} refs={refs} /></a>
            : <FieldValue field={field} record={record} definition={definition} refs={refs} />}
        </td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}
