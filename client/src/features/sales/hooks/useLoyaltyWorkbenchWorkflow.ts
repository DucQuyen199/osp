import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface LoyaltyEnrollFormState {
  party: string;
  tier: string;
}

export interface LoyaltyVoucherFormState {
  code: string;
  kind: 'percent' | 'amount';
  value: string;
  valid_until: string;
}

interface UseLoyaltyWorkbenchWorkflowArgs {
  members: RecordRow[];
  parties: Map<string, RecordRow>;
  selected: RecordRow | undefined;
  setSelectedId: (id: string) => void;
  load: (quiet?: boolean) => Promise<void>;
  t: TranslateFn;
}

export function useLoyaltyWorkbenchWorkflow({ members, parties, selected, setSelectedId, load, t }: UseLoyaltyWorkbenchWorkflowArgs) {
  const [form, setForm] = useState<LoyaltyEnrollFormState>({ party: '', tier: 'bronze' });
  const [voucherForm, setVoucherForm] = useState<LoyaltyVoucherFormState>({ code: '', kind: 'percent', value: '', valid_until: '' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    const registered = new Set(members.map((member) => member.party));
    setForm((current) => ({
      ...current,
      party: parties.has(current.party) && !registered.has(current.party)
        ? current.party : [...parties.keys()].find((party) => !registered.has(party)) || '',
    }));
  }, [members, parties]);

  async function run(key: string, operation: () => Promise<void>, message: string) {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); await load(true); setNotice(t(message)); }
    catch (reason) { setError(t((reason as { message?: string })?.message || 'Thao tác không thành công.')); }
    finally { setBusy(''); }
  }

  async function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run('member:create', async () => {
      const created = await api<RecordRow>(dataPath('loyalty.member'), { method: 'POST', body: { party: form.party, tier: form.tier } });
      setSelectedId(created.id); setForm((current) => ({ ...current, party: '' }));
    }, 'Đã đăng ký thành viên. Điểm sẽ được cộng tự động từ đơn hàng đủ điều kiện.');
  }

  async function changeTier(tier: string) {
    if (!selected || tier === selected.tier) return;
    await run(`${selected.id}:tier`, () => api(dataPath('loyalty.member', selected.id), { method: 'PATCH', body: { tier } }), 'Đã cập nhật hạng thành viên.');
  }

  async function createVoucher(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(voucherForm.value ?? '').trim().replace(/^([+-]?)\./, (_, sign) => `${sign}0.`);
    let validValue = false;
    try { validValue = compareDecimals(value, '0') > 0 && (voucherForm.kind !== 'percent' || compareDecimals(value, '100') < 0); } catch { /* Invalid decimal input is reported below. */ }
    if (!validValue) { setError(t('Giá trị voucher không hợp lệ.')); return; }
    const body = {
      code: voucherForm.code.trim().toUpperCase(),
      ...(voucherForm.kind === 'percent' ? { percent: value } : { amount: value }),
      ...(voucherForm.valid_until ? { valid_until: voucherForm.valid_until } : {}),
    };
    await run('voucher:create', async () => {
      await api(dataPath('loyalty.voucher'), { method: 'POST', body });
      setVoucherForm({ code: '', kind: 'percent', value: '', valid_until: '' });
    }, 'Đã phát hành voucher đơn lẻ. Mã được đánh dấu đã dùng khi đơn bán hoặc POS hoàn tất.');
  }

  return { form, setForm, voucherForm, setVoucherForm, busy, error, notice, enroll, changeTier, createVoucher };
}
