import React, { useEffect, useMemo, useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { localDate } from '../../lib/dates.ts';
import { fmtDate, fmtDateTime, fmtMoney, statusLabel, uiTextWith } from '../../lib/i18n.ts';
import { can, recordLabel } from '../../lib/state.ts';
import type { RecordRow } from '../../types/erp.ts';
import realEstateEnglish from './real-estate.en.ts';
import PropertyInventoryTable from './components/PropertyInventoryTable.tsx';
import SelectedPropertyWorkspace, { type LeaseActionFlags, type ReservationActionFlags } from './components/SelectedPropertyWorkspace.tsx';
import { useRealEstateWorkflow } from './hooks/useRealEstateWorkflow.ts';
import { useRealEstateWorkbenchData } from './hooks/useRealEstateWorkbenchData.ts';

const t = (text: string): string => uiTextWith(text, realEstateEnglish);
const today = localDate;

export default function RealEstateWorkbenchPage() {
  useDocumentTitle(`${t('Sàn giao dịch và cho thuê')} · OSP Suite`);
  const [selectedProperty, setSelectedProperty] = useState('');
  const {
    properties, reservations, viewings, leases, rentCycles, invoices, parties,
    loading, error, setError, load,
  } = useRealEstateWorkbenchData();
  useEffect(() => {
    setSelectedProperty((current) => properties.some((row) => row.id === current) ? current : properties[0]?.id || '');
  }, [properties]);
  const propertyById = useMemo(() => new Map(properties.map((row) => [row.id, row])), [properties]);
  const selected = propertyById.get(selectedProperty);
  const workflow = useRealEstateWorkflow({ properties, parties, selectedProperty, load, setError });
  const {
    propertyForm, setPropertyForm, viewingForm, reservationForm, leaseForm,
    busy, notice, createProperty, createViewing, createReservation, createLease,
    updateViewingField, updateReservationField, updateLeaseField,
    convertReservation, reserveReservation, expireReservation, cancelReservation,
    activateLease, issueRent, terminateLease,
  } = workflow;
  const saleInvoice = selected ? invoices.find((row) => row.source === 'property' && row.source_id === selected.id) : undefined;
  const availableCount = properties.filter((row) => row.status === 'available').length;
  const reservedCount = properties.filter((row) => row.status === 'reserved').length;
  const leasedCount = properties.filter((row) => row.status === 'leased').length;
  const invoiceByCycle = useMemo(() => new Map(invoices.filter((row) => row.source === 'real_estate_rent_cycle').map((row) => [row.source_id, row])), [invoices]);
  const viewingRows = useMemo(() => viewings.filter((row) => row.property === selectedProperty).sort((a, b) => String(a.at || '').localeCompare(String(b.at || ''))), [viewings, selectedProperty]);
  const reservationRows = useMemo(() => reservations.filter((row) => row.property === selectedProperty), [reservations, selectedProperty]);
  const leaseRows = useMemo(() => leases.filter((row) => row.property === selectedProperty), [leases, selectedProperty]);
  const cycleRows = useMemo(() => rentCycles.filter((row) => leaseRows.some((lease) => lease.id === row.lease)).sort((a, b) => String(b.due_date || '').localeCompare(String(a.due_date || ''))), [rentCycles, leaseRows]);
  const reservationActions = (row: RecordRow): ReservationActionFlags => ({
    reserve: row.status === 'draft' && can('real-estate.reservation.reserved'),
    convert: row.status === 'reserved' && can('real-estate.reservation.converted'),
    expire: row.status === 'reserved' && row.expires_on < today() && can('real-estate.reservation.expired'),
    cancel: ['draft', 'reserved'].includes(row.status || '') && can('real-estate.reservation.cancelled'),
  });
  const leaseActions = (row: RecordRow): LeaseActionFlags => ({
    activate: row.status === 'draft' && can('real-estate.lease.activated'),
    issueRent: row.status === 'active' && Boolean(row.next_rent_date) && row.next_rent_date <= today() && can('real-estate.lease.rent_due'),
    terminate: row.status === 'active' && can('real-estate.lease.terminated'),
  });
  const kindLabel = (kind: string): string => t({ apartment: 'Căn hộ', house: 'Nhà', land: 'Đất', office: 'Văn phòng', shop: 'Mặt bằng' }[kind] || 'Bất động sản');
  return <div className="page">
    <div className="page-head"><div><h1>{t('Sàn giao dịch và cho thuê')}</h1><p className="sub">{t('Quản lý giỏ hàng, lịch xem, giữ chỗ, chốt bán và hợp đồng thuê kèm kỳ thu tiền.')}</p></div><button className="btn btn-secondary" type="button" disabled={loading || Boolean(busy)} onClick={() => void load()}>{t('Làm mới')}</button></div>
    {error && <div className="alert danger" role="alert">{t(error)}</div>}{notice && <div className="alert success" role="status">{t(notice)}</div>}
    <div className="stats u-mb-16"><div className="card stat"><span className="stat-label">{t('Đang mở bán / cho thuê')}</span><strong className="stat-value">{availableCount}</strong></div><div className="card stat"><span className="stat-label">{t('Đang giữ chỗ')}</span><strong className="stat-value">{reservedCount}</strong></div><div className="card stat"><span className="stat-label">{t('Đang cho thuê')}</span><strong className="stat-value">{leasedCount}</strong></div></div>
    {can('real-estate.property.create') && <section className="card card-pad"><h2>{t('Đưa bất động sản vào giỏ hàng')}</h2><form className="form-grid" onSubmit={createProperty}>
      <label className="field"><span className="label">{t('Tên / mã căn *')}</span><input className="input" required value={propertyForm.title} onChange={(e) => setPropertyForm({ ...propertyForm, title: e.target.value })} /></label>
      <label className="field"><span className="label">{t('Loại hình')}</span><select className="select" value={propertyForm.kind} onChange={(e) => setPropertyForm({ ...propertyForm, kind: e.target.value })}>{[['apartment', 'Căn hộ'], ['house', 'Nhà'], ['land', 'Đất'], ['office', 'Văn phòng'], ['shop', 'Mặt bằng']].map(([value, label]) => <option key={value} value={value}>{t(label)}</option>)}</select></label>
      <label className="field"><span className="label">{t('Diện tích (m²)')}</span><input className="input" type="number" min="0.01" step="any" value={propertyForm.area} onChange={(e) => setPropertyForm({ ...propertyForm, area: e.target.value })} /></label>
      <label className="field"><span className="label">{t('Giá niêm yết')}</span><input className="input" type="number" min="0" step="any" value={propertyForm.price} onChange={(e) => setPropertyForm({ ...propertyForm, price: e.target.value })} /></label>
      <label className="field"><span className="label">{t('Địa chỉ')}</span><input className="input" value={propertyForm.address} onChange={(e) => setPropertyForm({ ...propertyForm, address: e.target.value })} /></label>
      <div className="row full"><span className="grow" /><button className="btn btn-primary" disabled={Boolean(busy)}>{t('Thêm bất động sản')}</button></div>
    </form></section>}
    {loading ? <div className="skeleton" data-h="row" /> : !properties.length ? <div className="card card-pad empty">{t('Chưa có bất động sản. Thêm tài sản mới để bắt đầu nhận lịch xem và giữ chỗ.')}</div> : <div className="layout-split u-mt-16">
      <PropertyInventoryTable properties={properties} selectedId={selectedProperty} onSelect={setSelectedProperty} kindLabel={kindLabel} fmtMoney={fmtMoney} statusLabel={statusLabel} t={t} />
      {selected && <SelectedPropertyWorkspace
        selected={selected} parties={parties} recordLabel={recordLabel}
        viewingForm={viewingForm} reservationForm={reservationForm} leaseForm={leaseForm}
        viewingRows={viewingRows} reservationRows={reservationRows} leaseRows={leaseRows}
        cycleRows={cycleRows} invoiceByCycle={invoiceByCycle} saleInvoice={saleInvoice}
        busy={busy} today={today} kindLabel={kindLabel} fmtDate={fmtDate} fmtDateTime={fmtDateTime}
        fmtMoney={fmtMoney} statusLabel={statusLabel} t={t}
        canCreateViewing={can('real-estate.viewing.create')}
        canCreateReservation={can('real-estate.reservation.create')}
        canCreateLease={can('real-estate.lease.create')}
        canCreateLeaseOrReserve={selected.status === 'available'}
        reservationActions={reservationActions} leaseActions={leaseActions}
        onViewingFieldChange={updateViewingField} onReservationFieldChange={updateReservationField}
        onLeaseFieldChange={updateLeaseField} onCreateViewing={createViewing}
        onCreateReservation={createReservation} onCreateLease={createLease}
        onConvertReservation={(row) => void convertReservation(row)} onReserveReservation={(row) => void reserveReservation(row)} onExpireReservation={(row) => void expireReservation(row)}
        onCancelReservation={(row) => void cancelReservation(row)} onActivateLease={(row) => void activateLease(row)}
        onIssueRent={(row) => void issueRent(row)} onTerminateLease={(row) => void terminateLease(row)}
      />}
    </div>}
  </div>;
}
