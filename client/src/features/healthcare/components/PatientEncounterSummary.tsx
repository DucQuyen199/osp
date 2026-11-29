import React from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';

type EncounterField = 'doctor' | 'diagnosis' | 'fee' | 'no_charge_reason';

interface PatientEncounterSummaryProps {
  patientLabel: string;
  patient: RecordRow | null | undefined;
  encounter: RecordRow;
  doctor: string;
  diagnosis: string;
  fee: string;
  noChargeReason: string;
  noChargeRequired: boolean;
  busy: boolean;
  canCompleteEncounter: boolean;
  fmtMoney: (value: DecimalLike) => string;
  statusLabel: (status: string) => string;
  onEncounterFieldChange: (field: EncounterField, value: string) => void;
  onCompleteEncounter: (event: FormEvent<HTMLFormElement>) => void | Promise<void>;
  t: TranslateFn;
  children?: ReactNode;
}

export default function PatientEncounterSummary({
  patientLabel,
  patient,
  encounter,
  doctor,
  diagnosis,
  fee,
  noChargeReason,
  noChargeRequired,
  busy,
  canCompleteEncounter,
  fmtMoney,
  statusLabel,
  onEncounterFieldChange,
  onCompleteEncounter,
  t,
  children,
}: PatientEncounterSummaryProps) {
  const genderLabel: Record<string, string> = { male: t('Nam'), female: t('Nữ'), other: t('Khác') };
  return <article className="card clinic-record">
    <header className="clinic-section-head">
      <div>
        <h2>{patientLabel}</h2>
        <p className="small muted">{patient?.dob ? `${t('Ngày sinh')} ${patient.dob}` : ''}{patient?.gender ? ` · ${genderLabel[String(patient.gender)] || patient.gender}` : ''}{patient?.blood_type ? ` · ${t('Nhóm máu')} ${patient.blood_type}` : ''}{patient?.insurance_no ? ` · ${t('Bảo hiểm')} ${patient.insurance_no}` : ''}</p>
      </div>
      <span className={`badge ${encounter.status === 'completed' ? 'success' : 'warning'}`}>{statusLabel(String(encounter.status || ''))}</span>
    </header>
    {patient?.allergies && <div className="alert warning clinic-allergy"><strong>{t('Dị ứng:')}</strong> {patient.allergies}</div>}
    {children}
    <dl className="clinic-summary">
      <div><dt>{t('Lý do khám')}</dt><dd>{encounter.complaint || t('Chưa ghi nhận')}</dd></div>
      <div><dt>{t('Chẩn đoán')}</dt><dd>{encounter.diagnosis || t('Chưa ghi nhận')}</dd></div>
      <div><dt>{t('Bác sĩ')}</dt><dd>{encounter.doctor || t('Chưa phân công')}</dd></div>
      <div><dt>{t('Phí khám')}</dt><dd>{encounter.fee != null ? fmtMoney(encounter.fee) : t('Chưa lập')}</dd></div>
      {encounter.no_charge_reason && <div><dt>{t('Lý do miễn/không thu phí')}</dt><dd>{encounter.no_charge_reason}</dd></div>}
    </dl>
    {encounter.status === 'open' && <form className="clinic-complete-form" onSubmit={onCompleteEncounter}>
      <h3>{t('Chẩn đoán và hoàn tất')}</h3>
      <label className="field"><span className="label">{t('Bác sĩ phụ trách *')}</span><input className="input" required value={doctor} onChange={(event) => onEncounterFieldChange('doctor', event.target.value)} /></label>
      <label className="field"><span className="label">{t('Chẩn đoán *')}</span><textarea className="textarea" required value={diagnosis} onChange={(event) => onEncounterFieldChange('diagnosis', event.target.value)} /></label>
      <label className="field"><span className="label">{t('Phí khám *')}</span><input className="input num" required type="number" min="0" step="any" value={fee} onChange={(event) => onEncounterFieldChange('fee', event.target.value)} /></label>
      {noChargeRequired && <label className="field"><span className="label">{t('Lý do miễn/không thu phí *')}</span><textarea className="textarea" required maxLength={500} value={noChargeReason} onChange={(event) => onEncounterFieldChange('no_charge_reason', event.target.value)} /><span className="small muted">{t('Lượt khám phí 0 không tạo khoản phải thu; lý do sẽ được lưu trong hồ sơ.')}</span></label>}
      <button className="btn btn-primary" type="submit" disabled={busy || !canCompleteEncounter}>{t('Hoàn tất lượt khám')}</button>
    </form>}
  </article>;
}
