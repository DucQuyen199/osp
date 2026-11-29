import { Fragment, useId, useRef, type KeyboardEvent } from 'react';
import { fmtDate, fmtDateTime, fmtMoney, fmtNumber, statusLabel, tone, uiText } from '../../lib/i18n.ts';
import { fieldLabelOf, recordLabel } from '../../lib/state.ts';
import { recordHref } from '../../lib/routes.ts';
import EventTimeline from '../../components/EventTimeline.tsx';
import type { BusinessEvent, DecimalLike, EntityDef, EntityField, RecordRow } from '../../types/erp.ts';
import type { RefMaps } from './hooks/useEntityDetailWorkflow.ts';

interface FieldValueProps {
  field: EntityField;
  value: unknown;
  refs: RefMaps;
  definition?: EntityDef;
  record: RecordRow;
}

function FieldValue({ field, value, refs, definition, record }: FieldValueProps) {
  if (value == null || value === '') return <span className="faint">—</span>;
  if (field.type === 'money') {
    const currency = record?.currency ? refs['master-data.currency']?.get(String(record.currency)) : undefined;
    return <span className="num">{fmtMoney(value as DecimalLike, typeof currency?.code === 'string' ? currency.code : undefined)}</span>;
  }
  if (field.type === 'number') return <span className="num">{fmtNumber(value as DecimalLike)}</span>;
  if (field.type === 'date') return fmtDate(String(value));
  if (field.type === 'datetime') return fmtDateTime(String(value));
  if (field.type === 'bool') return <span className={`badge plain ${value ? 'success' : ''}`}>{uiText(value ? 'Có' : 'Không')}</span>;
  if (field.type === 'enum') {
    return field.name === 'status' || definition?.states?.field === field.name
      ? <span className={`badge ${tone(String(value))}`}>{statusLabel(String(value))}</span>
      : statusLabel(String(value));
  }
  if (field.type === 'ref') {
    const refName = field.ref || '';
    const refId = String(value);
    const related = refs[refName]?.get(refId);
    return <a href={recordHref(refName, refId)}>{related ? recordLabel(refName, related) : `#${refId.slice(0, 8)}`}</a>;
  }
  if (field.type === 'json') return <pre className="mono small">{JSON.stringify(value, null, 2)}</pre>;
  if (field.type === 'text') return <span className="pre-wrap">{String(value)}</span>;
  return String(value);
}

export interface EntityDetailTabsProps {
  qname: string;
  definition?: EntityDef;
  record: RecordRow;
  refs: RefMaps;
  fields: EntityField[];
  tab: 'info' | 'flow';
  events: BusinessEvent[] | null;
  currentId: string;
  error: string;
  onTabChange: (tab: 'info' | 'flow') => void;
}

export default function EntityDetailTabs({
  qname,
  definition,
  record,
  refs,
  fields,
  tab,
  events,
  currentId,
  error,
  onTabChange,
}: EntityDetailTabsProps) {
  const tabBaseId = useId();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tabValues = ['info', 'flow'] as const;
  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const currentIndex = tabValues.indexOf(event.currentTarget.dataset.tab as 'info' | 'flow');
    let nextIndex: number;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabValues.length;
    else if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabValues.length) % tabValues.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = tabValues.length - 1;
    else return;
    event.preventDefault();
    onTabChange(tabValues[nextIndex]);
    tabRefs.current[nextIndex]?.focus();
  };
  const activeTabIndex = tabValues.indexOf(tab);
  const activeTabId = `${tabBaseId}-${tab}-tab`;

  return <>
    <div className="tabs" role="tablist" aria-label={uiText('Thông tin bản ghi')}>
      <button ref={(node) => { tabRefs.current[0] = node; }} id={`${tabBaseId}-info-tab`} className="tab" type="button" role="tab" data-tab="info" aria-selected={tab === 'info'} aria-controls={`${tabBaseId}-info-panel`} tabIndex={activeTabIndex === 0 ? 0 : -1} onKeyDown={handleTabKeyDown} onClick={() => onTabChange('info')}>{uiText('Thông tin')}</button>
      <button ref={(node) => { tabRefs.current[1] = node; }} id={`${tabBaseId}-flow-tab`} className="tab" type="button" role="tab" data-tab="flow" aria-selected={tab === 'flow'} aria-controls={`${tabBaseId}-flow-panel`} tabIndex={activeTabIndex === 1 ? 0 : -1} onKeyDown={handleTabKeyDown} onClick={() => onTabChange('flow')}>{uiText('Hệ quả liên mô-đun')}</button>
    </div>
    {tab !== 'info' && <div id={`${tabBaseId}-info-panel`} role="tabpanel" aria-labelledby={`${tabBaseId}-info-tab`} hidden />}
    {tab !== 'flow' && <div id={`${tabBaseId}-flow-panel`} role="tabpanel" aria-labelledby={`${tabBaseId}-flow-tab`} hidden />}
    {error && <div className="alert danger" role="alert">{uiText(error)}</div>}
    <div id={`${tabBaseId}-${tab}-panel`} role="tabpanel" aria-labelledby={activeTabId} tabIndex={0}>
    {tab === 'info' ? <dl className="dl">{fields.map((field) => <Fragment key={field.name}>
      <dt>{uiText(fieldLabelOf(qname, field.name))}</dt>
      <dd><FieldValue field={field} value={record[field.name]} refs={refs} definition={definition} record={record} /></dd>
    </Fragment>)}
      <dt>{uiText('Ngày tạo')}</dt><dd>{fmtDateTime(record.createdAt)}</dd>
      <dt>{uiText('Cập nhật')}</dt><dd>{fmtDateTime(record.updatedAt)}</dd>
      <dt>{uiText('Mã')}</dt><dd className="mono small">{record.id}</dd>
    </dl> : <div className="stack">
      <p className="muted">{uiText('Các bước đã chạy từ bản ghi này, gồm cả phản ứng tự động ở những mô-đun khác.')}</p>
      {events ? <EventTimeline events={events} currentId={currentId} /> : <div className="skeleton" data-h="row" aria-label={uiText('Đang tải chuỗi sự kiện')} />}
    </div>}
    </div>
  </>;
}
