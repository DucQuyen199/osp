import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { localDate, localDateTimeToIso } from '../../../lib/dates.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import type { RecordRow } from '../../../types/erp.ts';
import realEstateEnglish from '../real-estate.en.ts';

export interface PropertyFormState {
  title: string;
  kind: string;
  address: string;
  area: string;
  price: string;
}

export interface ViewingFormState {
  property: string;
  party: string;
  at: string;
  note: string;
}

export interface PropertyReservationFormState {
  property: string;
  party: string;
  number: string;
  agreed_price: string;
  expires_on: string;
  notes: string;
}

export interface LeaseFormState {
  property: string;
  tenant: string;
  rent: string;
  billing_interval: string;
  start_date: string;
  end_date: string;
}

const t = (text: string): string => uiTextWith(text, realEstateEnglish);
const today = localDate;
const action = (entityQname: string, row: RecordRow, verb: string): Promise<unknown> =>
  api(dataPath(entityQname, row.id, verb), { method: 'POST' });

export interface UseRealEstateWorkflowParams {
  properties: RecordRow[];
  parties: Map<string, RecordRow>;
  selectedProperty: string;
  load: (quiet?: boolean) => Promise<void>;
  setError: Dispatch<SetStateAction<string>>;
}

export function useRealEstateWorkflow({
  properties, parties, selectedProperty, load, setError,
}: UseRealEstateWorkflowParams) {
  const [propertyForm, setPropertyForm] = useState<PropertyFormState>({ title: '', kind: 'apartment', address: '', area: '', price: '' });
  const [viewingForm, setViewingForm] = useState<ViewingFormState>({ property: '', party: '', at: '', note: '' });
  const [reservationForm, setReservationForm] = useState<PropertyReservationFormState>({
    property: '', party: '', number: '', agreed_price: '', expires_on: today(), notes: '',
  });
  const [leaseForm, setLeaseForm] = useState<LeaseFormState>({
    property: '', tenant: '', rent: '', billing_interval: 'monthly', start_date: today(), end_date: '',
  });
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const availableProperty = properties.find((row) => row.status === 'available')?.id || '';
    const leaseProperty = properties.find((row) => ['available', 'reserved'].includes(row.status || ''))?.id || '';
    const defaultParty = [...parties.keys()][0] || '';
    setViewingForm((current) => ({ ...current, property: current.property || availableProperty }));
    setReservationForm((current) => ({ ...current, property: current.property || availableProperty, party: current.party || defaultParty }));
    setLeaseForm((current) => ({ ...current, property: current.property || leaseProperty, tenant: current.tenant || defaultParty }));
  }, [properties, parties]);

  async function run(label: string, operation: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(label); setError(''); setNotice('');
    try { await operation(); setNotice(t(success)); await load(true); return true; }
    catch (reason) { setError(t((reason as { message?: string })?.message || 'Thao tác không thành công.')); await load(true); return false; }
    finally { setBusy(''); }
  }
  async function createProperty(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('property', () => api(dataPath('real-estate.property'), {
      method: 'POST',
      body: {
        ...propertyForm,
        area: propertyForm.area ? String(propertyForm.area) : undefined,
        price: propertyForm.price ? String(propertyForm.price) : undefined,
      },
    }), 'Đã thêm bất động sản vào giỏ hàng.');
    setPropertyForm({ title: '', kind: 'apartment', address: '', area: '', price: '' });
  }
  async function createViewing(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const at = localDateTimeToIso(viewingForm.at);
    if (!at) { setError(t('Giờ xem không hợp lệ trong múi giờ kinh doanh.')); return; }
    await run('viewing', () => api(dataPath('real-estate.viewing'), {
      method: 'POST',
      body: {
        ...viewingForm, property: selectedProperty, party: viewingForm.party || undefined, at,
      },
    }), 'Đã xếp lịch xem bất động sản.');
    setViewingForm((current) => ({ ...current, at: '', note: '' }));
  }
  async function createReservation(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const succeeded = await run('reservation', async () => {
      const row = await api<RecordRow>(dataPath('real-estate.reservation'), {
        method: 'POST',
        body: {
          ...reservationForm, property: selectedProperty, agreed_price: String(reservationForm.agreed_price), status: 'draft',
        },
      });
      await action('real-estate.reservation', row, 'reserved');
    }, 'Đã xác nhận giữ chỗ; bất động sản đã chuyển trạng thái giữ chỗ.');
    if (succeeded) setReservationForm((current) => ({ ...current, number: '', agreed_price: '', notes: '' }));
  }
  async function createLease(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('lease', () => api(dataPath('real-estate.lease'), {
      method: 'POST',
      body: {
        ...leaseForm, property: selectedProperty, rent: String(leaseForm.rent), status: 'draft',
      },
    }), 'Đã tạo dự thảo hợp đồng thuê. Kích hoạt hợp đồng sau khi chốt điều khoản.');
    setLeaseForm((current) => ({ ...current, rent: '', end_date: '' }));
  }
  async function transition(entityQname: string, row: RecordRow, verb: string, success: string): Promise<void> {
    await run(`${row.id}:${verb}`, () => action(entityQname, row, verb), success);
  }
  const updateViewingField = (field: keyof ViewingFormState, value: string): void => setViewingForm((form) => ({ ...form, [field]: value }));
  const updateReservationField = (field: keyof PropertyReservationFormState, value: string): void => setReservationForm((form) => ({ ...form, [field]: value }));
  const updateLeaseField = (field: keyof LeaseFormState, value: string): void => setLeaseForm((form) => ({ ...form, [field]: value }));
  const convertReservation = (row: RecordRow): Promise<void> => transition('real-estate.reservation', row, 'converted', 'Đã chốt giao dịch; tài sản được ghi nhận đã bán và hóa đơn đã tạo.');
  const reserveReservation = (row: RecordRow): Promise<void> => transition('real-estate.reservation', row, 'reserved', 'Đã xác nhận giữ chỗ; bất động sản đã chuyển trạng thái giữ chỗ.');
  const expireReservation = (row: RecordRow): Promise<void> => transition('real-estate.reservation', row, 'expired', 'Đã hết hạn giữ chỗ; tài sản được giải phóng.');
  const cancelReservation = (row: RecordRow): Promise<void> => transition('real-estate.reservation', row, 'cancelled', 'Đã hủy phiếu giữ chỗ; trạng thái tài sản được cập nhật.');
  const activateLease = (row: RecordRow): Promise<void> => transition('real-estate.lease', row, 'activated', 'Đã kích hoạt hợp đồng; tài sản được chuyển sang đang cho thuê.');
  const issueRent = (row: RecordRow): Promise<void> => transition('real-estate.lease', row, 'rent_due', 'Đã phát hành các kỳ thu tiền thuê đến hạn và hóa đơn.');
  const terminateLease = (row: RecordRow): Promise<void> => transition('real-estate.lease', row, 'terminated', 'Đã kết thúc hợp đồng; tài sản được đưa về trạng thái sẵn sàng.');

  return {
    propertyForm, setPropertyForm, viewingForm, reservationForm, leaseForm,
    busy, notice, createProperty, createViewing, createReservation, createLease,
    updateViewingField, updateReservationField, updateLeaseField,
    convertReservation, reserveReservation, expireReservation, cancelReservation,
    activateLease, issueRent, terminateLease,
  };
}
