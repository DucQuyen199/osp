import React from 'react';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';

interface PayrollRunPayslipsTableProps {
  rows: RecordRow[];
  employees: Map<string, RecordRow>;
  totalNet: string;
  recordLabel: (qname: string, rec: RecordRow | null | undefined) => string;
  fmtMoney: (value: DecimalLike) => string;
  t: TranslateFn;
}

export default function PayrollRunPayslipsTable({
  rows, employees, totalNet, recordLabel, fmtMoney, t,
}: PayrollRunPayslipsTableProps) {
  const contributionAmount = (value: unknown): string =>
    fmtMoney(typeof value === 'number' || typeof value === 'string' ? value : 0);
  return <div className="table-wrap"><table className="table">
    <thead><tr><th>{t('Nhân viên')}</th><th>{t('Ngày công')}</th><th>{t('Lương gộp')}</th><th>{t('Khấu trừ')}</th><th>{t('Đóng góp nhân viên')}</th><th>{t('Đóng góp doanh nghiệp')}</th><th>{t('Chi tiết bảo hiểm')}</th><th>{t('Thực nhận')}</th></tr></thead>
    <tbody>{rows.map((slip) => <tr key={slip.id}>
      <td>{employees.get(String(slip.employee)) ? recordLabel('hrm.employee', employees.get(String(slip.employee))) : t('Nhân viên')}{slip.contribution_region && <small className="muted"> · {t('Vùng')} {String(slip.contribution_region)}</small>}</td>
      <td>{slip.paid_days} / {slip.working_days}</td>
      <td>{fmtMoney(slip.gross || 0)}</td>
      <td>{fmtMoney(slip.deductions || 0)}</td>
      <td>{fmtMoney(slip.employee_contribution || 0)}</td>
      <td>{fmtMoney(slip.employer_contribution || 0)}</td>
      <td><details>
        <summary>{t('Xem chi tiết')}</summary>
        {Array.isArray(slip.contribution_breakdown) && slip.contribution_breakdown.length > 0
          ? <ul className="stack-sm">{slip.contribution_breakdown.map((item: Record<string, unknown>, index: number) => <li key={`${String(item.code || 'component')}-${index}`}>
            <strong>{String(item.name || item.code || t('Khoản đóng'))}</strong>
            <div className="small muted">{t('Căn cứ')}: {contributionAmount(item.contribution_base)} · {t('Người lao động')}: {contributionAmount(item.employee_contribution)} ({String(item.employee_rate ?? 0)}%) · {t('Doanh nghiệp')}: {contributionAmount(item.employer_contribution)} ({String(item.employer_rate ?? 0)}%)</div>
          </li>)}</ul>
          : <span className="small muted">{t('Không có khoản bảo hiểm trong kỳ này')}</span>}
      </details></td>
      <td><strong>{fmtMoney(slip.net || 0)}</strong></td>
    </tr>)}</tbody>
    <tfoot><tr><th colSpan={7}>{t('Tổng thực nhận')}</th><th>{fmtMoney(totalNet)}</th></tr></tfoot>
  </table></div>;
}
