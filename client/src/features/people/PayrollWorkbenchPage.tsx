import React, { useEffect, useMemo, useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { selectableTableRowProps } from '../../lib/accessibility.ts';
import { localMonth } from '../../lib/dates.ts';
import { fmtDate, fmtMoney, statusLabel, uiTextWith } from '../../lib/i18n.ts';
import { addDecimals, compareDecimals, minDecimal } from '../../lib/decimal.ts';
import { app, can, recordLabel } from '../../lib/state.ts';
import { listHref } from '../../lib/routes.ts';
import type { DecimalLike, RecordRow } from '../../types/erp.ts';
import payrollEnglish from './payroll.en.ts';
import PayrollAnnualReportPanel from './components/PayrollAnnualReportPanel.tsx';
import PayrollRunPayslipsTable from './components/PayrollRunPayslipsTable.tsx';
import { usePayrollWorkbenchData } from './hooks/usePayrollWorkbenchData.ts';
import { usePayrollWorkflow } from './hooks/usePayrollWorkflow.ts';
import type { AnnualReportRow } from './hooks/usePayrollWorkflow.ts';

const t = (text: string): string => uiTextWith(text, payrollEnglish);
const weekdayOptions: Array<[number, string]> = [[1, 'T2'], [2, 'T3'], [3, 'T4'], [4, 'T5'], [5, 'T6'], [6, 'T7'], [7, 'CN']];

export default function PayrollWorkbenchPage() {
  useDocumentTitle(`${t('Bảng lương')} · OSP Suite`);
  const workflowApproval = app.meta?.modules?.some((module) => module.id === 'workflow-approval') || false;
  const { runs, payslips, employees, approvalRequests, taxDeductions, taxPolicies, loading, error, setError, load } = usePayrollWorkbenchData(workflowApproval);
  const [selectedId, setSelectedId] = useState('');
  const [reportYear, setReportYear] = useState(localMonth().slice(0, 4));
  useEffect(() => {
    setSelectedId((id) => runs.some((row) => row.id === id) ? id : runs[0]?.id || '');
  }, [runs]);
  const selected = runs.find((row) => row.id === selectedId);
  const runSlips = useMemo(() => payslips.filter((row) => row.run === selectedId).sort((a, b) => String(employees.get(String(a.employee))?.name || '').localeCompare(String(employees.get(String(b.employee))?.name || ''), 'vi')), [payslips, selectedId, employees]);
  const runSlipNetTotal = addDecimals(runSlips.map((slip) => slip.net || 0));
  const annualDeductionCaps = useMemo(() => {
    const start = `${reportYear}-01-01`;
    const end = `${reportYear}-12-31`;
    const policies = taxPolicies.filter((policy) => policy.status === 'approved' && String(policy.effective_from || '') <= end && String(policy.effective_to || '9999-12-31') >= start);
    const getCap = (field: string): DecimalLike | null => {
      if (!policies.length || policies.some((policy) => policy[field] === null || policy[field] === undefined || policy[field] === '')) return null;
      const values = policies.map((policy) => policy[field] as DecimalLike).filter((value) => value !== null && value !== undefined && value !== ('' as unknown));
      if (!values.length || values.some((value) => compareDecimals(value, values[0]) !== 0)) return null;
      return values[0];
    };
    return { medical: getCap('annual_medical_deduction_cap'), education: getCap('annual_education_deduction_cap') };
  }, [taxPolicies, reportYear]);

  const annualReport = useMemo<AnnualReportRow[]>(() => {
    const paidRuns = new Set(runs.filter((row) => row.status === 'paid' && String(row.payment_date || '').startsWith(`${reportYear}-`)).map((row) => row.id));
    interface Accumulator {
      employee: string;
      paidRuns: Set<string>;
      gross: string;
      taxable_income: string;
      income_tax: string;
      employee_contribution: string;
      net: string;
      medical_claims?: string;
      education_claims?: string;
    }
    const byEmployee = new Map<string, Accumulator>();
    const blankAcc = (employeeId: string): Accumulator => ({
      employee: employeeId, paidRuns: new Set<string>(), gross: '0', taxable_income: '0', income_tax: '0', employee_contribution: '0', net: '0',
    });
    for (const slip of payslips) {
      if (!paidRuns.has(String(slip.run)) || !slip.employee) continue;
      const empId = String(slip.employee);
      const current = byEmployee.get(empId) || blankAcc(empId);
      current.paidRuns.add(String(slip.run));
      for (const field of ['gross', 'taxable_income', 'income_tax', 'employee_contribution', 'net'] as const) {
        current[field] = addDecimals([current[field], slip[field] || 0]);
      }
      byEmployee.set(empId, current);
    }
    for (const claim of taxDeductions) {
      if (claim.status !== 'approved' || String(claim.tax_year) !== reportYear || !claim.employee) continue;
      const empId = String(claim.employee);
      const current = byEmployee.get(empId) || { ...blankAcc(empId), medical_claims: '0', education_claims: '0' };
      const field = claim.category === 'medical' ? 'medical_claims' : claim.category === 'education' ? 'education_claims' : null;
      if (field) current[field] = addDecimals([current[field] || 0, claim.approved_amount || 0]);
      byEmployee.set(empId, current);
    }
    return [...byEmployee.values()].map((row): AnnualReportRow => ({
      employee: row.employee,
      paidRuns: row.paidRuns.size,
      gross: row.gross,
      taxable_income: row.taxable_income,
      income_tax: row.income_tax,
      employee_contribution: row.employee_contribution,
      net: row.net,
      medical_claims: row.medical_claims,
      education_claims: row.education_claims,
      medical_deduction: annualDeductionCaps.medical === null ? null : minDecimal(row.medical_claims || 0, annualDeductionCaps.medical),
      education_deduction: annualDeductionCaps.education === null ? null : minDecimal(row.education_claims || 0, annualDeductionCaps.education),
    })).sort((a, b) => String(employees.get(a.employee)?.name || '').localeCompare(String(employees.get(b.employee)?.name || ''), 'vi'));
  }, [runs, payslips, employees, taxDeductions, annualDeductionCaps, reportYear]);

  const annualTotals = useMemo(() => Object.fromEntries(
    (['gross', 'taxable_income', 'income_tax', 'employee_contribution', 'net', 'medical_deduction', 'education_deduction'] as const)
      .map((field) => [field, annualReport.some((row) => row[field] === null)
        ? null
        : addDecimals(annualReport.map((row) => row[field] || 0))]),
  ) as Record<string, string | null>, [annualReport]);

  const workflow = usePayrollWorkflow({ load, setSelectedId, setError, annualReport, employees, reportYear, t });
  const { form, setForm, busy, notice, createRun, doAction, exportAnnualReport } = workflow;
  const reportYears = useMemo(() => {
    const years = new Set([localMonth().slice(0, 4), ...runs.map((row) => String(row.period || '').slice(0, 4)), ...taxDeductions.map((row) => String(row.tax_year || ''))].filter((year) => /^\d{4}$/.test(year)));
    return [...years].sort((a, b) => b.localeCompare(a));
  }, [runs, taxDeductions]);
  const totals = useMemo(() => ({
    draft: runs.filter((row) => ['draft', 'rejected'].includes(String(row.status || ''))).length,
    pending: runs.filter((row) => row.status === 'submitted').length,
    approved: runs.filter((row) => row.status === 'approved').length,
    paid: runs.filter((row) => row.status === 'paid').length,
  }), [runs]);
  const runApproval = (row: RecordRow): RecordRow | undefined => approvalRequests.find((item) => item.entity === 'payroll.payroll_run' && item.record_id === row.id);
  const selectedApproval = selected ? runApproval(selected) : undefined;
  const canDirectApprove = !workflowApproval && can('payroll.payroll_run.approved');
  const inputLinks = ([
    ['payroll.overtime_entry.read', 'payroll.overtime_entry', 'Tăng ca'],
    ['payroll.payroll_adjustment.read', 'payroll.payroll_adjustment', 'Điều chỉnh lương'],
    ['payroll.tax_policy.read', 'payroll.tax_policy', 'Chính sách thuế'],
    ['payroll.tax_deduction.read', 'payroll.tax_deduction', 'Hồ sơ giảm trừ thuế năm'],
    ['payroll.contribution_policy.read', 'payroll.contribution_policy', 'Chính sách đóng góp'],
    ['payroll.contribution_remittance.read', 'payroll.contribution_remittance', 'Nộp khoản đóng góp'],
    ['hrm.attendance.read', 'hrm.attendance', 'Chấm công'],
    ['hrm.leave_request.read', 'hrm.leave_request', 'Nghỉ phép'],
  ] as const).filter(([permission]) => can(permission));

  return <div className="page">
    <div className="page-head"><div><h1>{t('Điều hành bảng lương')}</h1><p className="sub">{t('Chốt kỳ lương từ chấm công, phép, tăng ca và chính sách đã duyệt; gửi phê duyệt, ghi sổ kế toán và xác nhận chi trả.')}</p></div><button className="btn btn-secondary" type="button" disabled={loading || Boolean(busy)} onClick={() => void load()}>{t('Làm mới')}</button></div>
    {error && <div className="alert danger" role="alert">{t(error)}</div>}{notice && <div className="alert success" role="status">{t(notice)}</div>}
    <div className="stats u-mb-16"><div className="card stat"><span className="stat-label">{t('Nháp / cần xử lý')}</span><strong className="stat-value">{totals.draft}</strong></div><div className="card stat"><span className="stat-label">{t('Chờ duyệt')}</span><strong className="stat-value">{totals.pending}</strong></div><div className="card stat"><span className="stat-label">{t('Đã duyệt / chờ trả')}</span><strong className="stat-value">{totals.approved}</strong></div><div className="card stat"><span className="stat-label">{t('Đã chi trả')}</span><strong className="stat-value">{totals.paid}</strong></div></div>
    {can('payroll.payroll_run.create') && <section className="card card-pad"><h2>{t('Mở kỳ lương')}</h2><form className="form-grid" onSubmit={createRun}><label className="field"><span className="label">{t('Kỳ lương *')}</span><input className="input" required type="month" value={form.period} onChange={(event) => setForm({ ...form, period: event.target.value })} /></label><label className="field"><span className="label">{t('Giờ chuẩn mặc định mỗi ngày')}</span><input className="input num" type="number" min="1" max="24" step="0.25" value={form.hours_per_day} onChange={(event) => setForm({ ...form, hours_per_day: event.target.value })} /><span className="small muted">{t('Giờ chuẩn riêng trong hồ sơ nhân viên được ưu tiên; giá trị này dùng khi nhân viên chưa cấu hình. Thời gian vượt chuẩn tính qua tăng ca đã duyệt.')}</span></label><fieldset className="field u-box-reset"><legend className="label">{t('Ngày làm việc mặc định trong tuần *')}</legend><div className="row wrap u-gap-12">{weekdayOptions.map(([day, label]) => <label className="row small u-gap-5" key={day}><input type="checkbox" checked={form.working_weekdays.includes(day)} onChange={() => setForm((current) => ({ ...current, working_weekdays: current.working_weekdays.includes(day) ? current.working_weekdays.filter((value) => value !== day) : [...current.working_weekdays, day].sort((a, b) => a - b) }))} />{t(label)}</label>)}</div><span className="small muted">{t('Mặc định thứ Hai–thứ Sáu. Hệ thống ưu tiên lịch tuần của từng nhân viên và lịch theo ngày/ca xoay đã áp dụng trong HRM; lịch của kỳ dùng làm giá trị mặc định khi nhân viên chưa cấu hình.')}</span></fieldset><label className="field"><span className="label">{t('Ngày dự kiến chi *')}</span><input className="input" required type="date" value={form.payment_date} onChange={(event) => setForm({ ...form, payment_date: event.target.value })} /></label><label className="field"><span className="label">{t('Phương thức chi *')}</span><select className="select" required value={form.payment_method} onChange={(event) => setForm({ ...form, payment_method: event.target.value })}><option value="bank">{t('Chuyển khoản')}</option><option value="cash">{t('Tiền mặt')}</option></select></label><div className="row"><span className="grow" /><button className="btn btn-primary" disabled={Boolean(busy) || !form.period || !form.payment_date || !form.working_weekdays.length}>{t('Tạo kỳ lương nháp')}</button></div></form></section>}
    <section className="card card-pad u-mt-16"><div className="row wrap"><h2>{t('Đầu vào và chính sách')}</h2><span className="grow" /><span className="small muted">{t('Hoàn tất và duyệt dữ liệu nguồn trước khi tính kỳ lương.')}</span></div><div className="row wrap u-mt-8">{inputLinks.map(([, entity, label]) => <a className="btn btn-secondary btn-sm" key={entity} href={listHref(entity)}>{t(label)}</a>)}</div></section>
    {can('payroll.payroll_run.read') && can('payroll.payslip.read') && <PayrollAnnualReportPanel
      rows={annualReport} totals={annualTotals} employees={employees} reportYear={reportYear}
      reportYears={reportYears} loading={loading} onYearChange={setReportYear}
      onExport={exportAnnualReport} t={t}
    />}
    {loading ? <div className="skeleton" data-h="row" /> : !runs.length ? <div className="card card-pad empty u-mt-16">{t('Chưa có kỳ lương. Mở kỳ mới sau khi xác nhận kỳ chấm công và chính sách lương.')}</div> : <div className="layout-split u-mt-16">
      <section className="card card-pad"><h2>{t('Các kỳ lương')}</h2><div className="table-wrap"><table className="table"><thead><tr><th>{t('Kỳ')}</th><th>{t('Ngày chi')}</th><th>{t('Thực nhận')}</th><th>{t('Trạng thái')}</th></tr></thead><tbody>{runs.map((row) => <tr {...selectableTableRowProps} key={row.id} aria-selected={selectedId === row.id} className={[selectedId === row.id ? 'selected' : '', 'u-pointer'].filter(Boolean).join(' ')} onClick={() => setSelectedId(row.id)}><td><strong>{row.period}</strong><div className="small muted">{runSlips.length && selectedId === row.id ? `${runSlips.length} ${t('phiếu lương')}` : ''}</div></td><td>{fmtDate(row.payment_date)}</td><td>{fmtMoney(row.total_net || 0)}</td><td>{t(statusLabel(String(row.status || '')))}</td></tr>)}</tbody></table></div></section>
      {selected && <section className="card card-pad"><div className="row wrap"><div><h2>{t('Bảng lương')} {selected.period}</h2><div className="small muted">{runSlips.length} {t('nhân viên')} · {fmtMoney(selected.total_net || 0)} {t('thực nhận')} · {t('Chi ngày')} {fmtDate(selected.payment_date)} {t('bằng')} {t(selected.payment_method === 'cash' ? 'tiền mặt' : 'chuyển khoản')} · {t('Ngày làm việc mặc định:')} {(Array.isArray(selected.working_weekdays) ? (selected.working_weekdays as Array<number | string>) : [1, 2, 3, 4, 5]).map((day) => t(weekdayOptions.find(([number]) => number === Number(day))?.[1] || '')).filter(Boolean).join(', ')}</div></div><span className="grow" /><span className="badge warning">{t(statusLabel(String(selected.status || '')))}</span></div>
        {selected.status === 'submitted' && workflowApproval && selectedApproval && <p className="small muted u-mt-10">{t('Yêu cầu duyệt:')} <a href={`#/e/workflow-approval/approval_request/${selectedApproval.id}`}>{t(statusLabel(String(selectedApproval.status || '')))} · {t('mở yêu cầu')}</a></p>}
        <div className="row wrap u-margin-12-0">{selected.status === 'draft' && can('payroll.payroll_run.calculated') && <button className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => void doAction(selected, 'calculated')}>{t(runSlips.length ? 'Tính lại từ dữ liệu hiện tại' : 'Tính bảng lương')}</button>}{selected.status === 'draft' && can('payroll.payroll_run.submitted') && <button className="btn btn-primary btn-sm" disabled={Boolean(busy) || !runSlips.length || compareDecimals(selected.total_net || 0, 0) <= 0} onClick={() => void doAction(selected, 'submitted')}>{t('Gửi duyệt và khóa kỳ')}</button>}{selected.status === 'submitted' && canDirectApprove && <><button className="btn btn-primary btn-sm" disabled={Boolean(busy)} onClick={() => void doAction(selected, 'approved')}>{t('Duyệt và ghi sổ')}</button>{can('payroll.payroll_run.rejected') && <button className="btn btn-secondary btn-sm" disabled={Boolean(busy)} onClick={() => void doAction(selected, 'rejected')}>{t('Từ chối')}</button>}</>}{selected.status === 'approved' && can('payroll.payroll_run.paid') && <button className="btn btn-primary btn-sm" disabled={Boolean(busy) || !selected.payment_date || !selected.payment_method} onClick={() => void doAction(selected, 'paid')}>{t('Xác nhận đã chi trả')}</button>}{['draft', 'rejected'].includes(String(selected.status || '')) && can('payroll.payroll_run.cancelled') && <button className="btn btn-ghost btn-sm" disabled={Boolean(busy)} onClick={() => void doAction(selected, 'cancelled')}>{t('Hủy bản nháp')}</button>}</div>
        {runSlips.length > 0 && <PayrollRunPayslipsTable rows={runSlips} employees={employees} totalNet={runSlipNetTotal} recordLabel={recordLabel} fmtMoney={fmtMoney} t={t} />}
        {selected.status === 'draft' && <p className="small muted u-mt-12">{t('Tính lại sẽ thay thế toàn bộ phiếu lương nháp của kỳ. Sau khi gửi duyệt, kỳ bị khóa; thay đổi chấm công/nhân sự cần hoàn tất trước thời điểm này.')}</p>}
      </section>}
    </div>}
    <p className="small muted u-mt-12">{t('Khi duyệt, hệ thống tạo bút toán chi phí và công nợ lương. Khi xác nhận đã trả, hệ thống tạo payment kế toán qua tài khoản tiền mặt hoặc ngân hàng tương ứng.')}</p>
  </div>;
}
