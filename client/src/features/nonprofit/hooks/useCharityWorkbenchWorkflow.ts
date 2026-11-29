import { type Dispatch, type FormEvent, type SetStateAction, useEffect, useState } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface CharityProgramForm {
  name: string;
  budget: string;
}

export interface CharityBeneficiaryForm {
  party: string;
  program: string;
}

export interface CharityDonationForm {
  donor: string;
  program: string;
  amount: string;
  method: string;
  note: string;
}

export interface CharityDisbursementForm {
  beneficiary: string;
  program: string;
  expense_account: string;
  amount: string;
  method: string;
  purpose: string;
}

export type DisbursementVerb = 'approved' | 'rejected' | 'paid';

export interface UseCharityWorkbenchWorkflowParams {
  programs: RecordRow[];
  beneficiaries: RecordRow[];
  parties: Map<string, RecordRow>;
  accounts: RecordRow[];
  load: (quiet?: boolean) => Promise<void>;
  setError: Dispatch<SetStateAction<string>>;
  t: TranslateFn;
}

export interface UseCharityWorkbenchWorkflowResult {
  programId: string;
  setProgramId: Dispatch<SetStateAction<string>>;
  programForm: CharityProgramForm;
  setProgramForm: Dispatch<SetStateAction<CharityProgramForm>>;
  beneficiaryForm: CharityBeneficiaryForm;
  setBeneficiaryForm: Dispatch<SetStateAction<CharityBeneficiaryForm>>;
  donationForm: CharityDonationForm;
  setDonationForm: Dispatch<SetStateAction<CharityDonationForm>>;
  disbursementForm: CharityDisbursementForm;
  setDisbursementForm: Dispatch<SetStateAction<CharityDisbursementForm>>;
  busy: string;
  notice: string;
  changeProgram: (id: string) => void;
  createProgram: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  createBeneficiary: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  createDonation: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  receiveDonation: (row: RecordRow) => Promise<void>;
  createDisbursement: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  changeDisbursement: (row: RecordRow, verb: DisbursementVerb) => Promise<void>;
}

const action = (entity: string, row: RecordRow, verb: string): Promise<unknown> =>
  api(dataPath(entity, row.id, verb), { method: 'POST' });

export function useCharityWorkbenchWorkflow({
  programs,
  beneficiaries,
  parties,
  accounts,
  load,
  setError,
  t,
}: UseCharityWorkbenchWorkflowParams): UseCharityWorkbenchWorkflowResult {
  const [programId, setProgramId] = useState('');
  const [programForm, setProgramForm] = useState<CharityProgramForm>({ name: '', budget: '' });
  const [beneficiaryForm, setBeneficiaryForm] = useState<CharityBeneficiaryForm>({ party: '', program: '' });
  const [donationForm, setDonationForm] = useState<CharityDonationForm>({ donor: '', program: '', amount: '', method: 'bank', note: '' });
  const [disbursementForm, setDisbursementForm] = useState<CharityDisbursementForm>({ beneficiary: '', program: '', expense_account: '', amount: '', method: 'bank', purpose: '' });
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setProgramId((current) => programs.some((row) => row.id === current) ? current : programs[0]?.id || '');
    const firstProgram = programs[0]?.id || '';
    const firstParty = [...parties.keys()][0] || '';
    setBeneficiaryForm((current) => ({ ...current, program: current.program || firstProgram, party: current.party || firstParty }));
    setDonationForm((current) => ({ ...current, program: current.program || firstProgram, donor: current.donor || firstParty }));
    setDisbursementForm((current) => ({
      ...current,
      program: current.program || firstProgram,
      expense_account: current.expense_account || accounts[0]?.id || '',
      beneficiary: current.beneficiary || beneficiaries.find((row) => row.program === firstProgram)?.id || '',
    }));
  }, [programs, parties, accounts, beneficiaries]);

  async function run(key: string, operation: () => Promise<unknown>, success: string): Promise<boolean> {
    setBusy(key); setError(''); setNotice('');
    try {
      await operation();
      setNotice(t(success));
      await load(true);
      return true;
    } catch (reason) {
      setError(t((reason as { message?: string })?.message || 'Thao tác không thành công.'));
      await load(true);
      return false;
    } finally { setBusy(''); }
  }

  async function createProgram(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const created = await run('program', () => api(dataPath('charity.program'), {
      method: 'POST', body: { name: programForm.name.trim(), budget: programForm.budget.trim() || undefined },
    }), 'Đã tạo chương trình và ngân sách mục tiêu.');
    if (created) setProgramForm({ name: '', budget: '' });
  }

  async function createBeneficiary(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('beneficiary', () => api(dataPath('charity.beneficiary'), {
      method: 'POST', body: { ...beneficiaryForm, program: programId },
    }), 'Đã thêm người thụ hưởng vào chương trình.');
  }

  async function createDonation(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const created = await run('donation', () => api(dataPath('charity.donation'), {
      method: 'POST', body: { ...donationForm, program: programId || undefined, amount: String(donationForm.amount), status: 'pledged' },
    }), 'Đã ghi nhận cam kết ủng hộ. Khi tiền về, xác nhận đã nhận để ghi thu kế toán.');
    if (created) setDonationForm((current) => ({ ...current, amount: '', note: '' }));
  }

  async function receiveDonation(row: RecordRow): Promise<void> {
    await run(`${row.id}:received`, () => action('charity.donation', row, 'received'), 'Đã xác nhận nhận tiền; hệ thống ghi nhận khoản thu vào kế toán.');
  }

  async function createDisbursement(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const created = await run('disbursement', () => api(dataPath('charity.disbursement'), {
      method: 'POST', body: { ...disbursementForm, program: programId, amount: String(disbursementForm.amount), status: 'requested' },
    }), 'Đã gửi đề nghị chi để bộ phận tài chính xét duyệt.');
    if (created) setDisbursementForm((current) => ({ ...current, amount: '', purpose: '' }));
  }

  async function changeDisbursement(row: RecordRow, verb: DisbursementVerb): Promise<void> {
    const messages: Record<DisbursementVerb, string> = {
      approved: 'Đã duyệt đề nghị chi và giữ ngân sách chương trình.',
      rejected: 'Đã từ chối đề nghị chi.',
      paid: 'Đã ghi nhận giải ngân; hệ thống tạo chứng từ thanh toán kế toán.',
    };
    await run(`${row.id}:${verb}`, () => action('charity.disbursement', row, verb), messages[verb]);
  }

  function changeProgram(id: string): void {
    setProgramId(id);
    setBeneficiaryForm((current) => ({ ...current, program: id, party: '' }));
    setDonationForm((current) => ({ ...current, program: id }));
    setDisbursementForm((current) => ({ ...current, program: id, beneficiary: '' }));
  }

  return {
    programId, setProgramId, programForm, setProgramForm,
    beneficiaryForm, setBeneficiaryForm, donationForm, setDonationForm,
    disbursementForm, setDisbursementForm, busy, notice, changeProgram,
    createProgram, createBeneficiary, createDonation, receiveDonation,
    createDisbursement, changeDisbursement,
  };
}
