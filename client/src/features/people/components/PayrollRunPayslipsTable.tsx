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
  return <div className="table-wrap"><table className="table">
    <thead><tr><th>{t('Nhân viên')}</th><th>{t('Ngày công')}</th><th>{t('Lương gộp')}</th><th>{t('Khấu trừ')}</th><th>{t('Thực nhận')}</th></tr></thead>
    <tbody>{rows.map((slip) => <tr key={slip.id}>
      <td>{employees.get(String(slip.employee)) ? recordLabel('hrm.employee', employees.get(String(slip.employee))) : t('Nhân viên')}</td>
      <td>{slip.paid_days} / {slip.working_days}</td>
      <td>{fmtMoney(slip.gross || 0)}</td>
      <td>{fmtMoney(slip.deductions || 0)}</td>
      <td><strong>{fmtMoney(slip.net || 0)}</strong></td>
    </tr>)}</tbody>
    <tfoot><tr><th colSpan={4}>{t('Tổng thực nhận')}</th><th>{fmtMoney(totalNet)}</th></tr></tfoot>
  </table></div>;
}
