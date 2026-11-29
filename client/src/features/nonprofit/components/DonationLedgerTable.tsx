import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';

export type PaymentMethodOption = [string, string];

export interface DonationLedgerTableProps {
  rows?: RecordRow[];
  partyName: (id: string) => string;
  methods: PaymentMethodOption[];
  fmtMoney: (n: DecimalLike, currency?: string) => string;
  statusLabel: (status: string) => string;
  canReceive: boolean;
  busy: string;
  onReceive: (row: RecordRow) => void | Promise<void>;
  t: TranslateFn;
}

/** Renders donation records and emits receipt requests to the charity workbench. */
export default function DonationLedgerTable({
  rows = [],
  partyName,
  methods,
  fmtMoney,
  statusLabel,
  canReceive,
  busy,
  onReceive,
  t,
}: DonationLedgerTableProps) {
  return <div className="table-wrap u-mt-14"><table className="table">
    <thead><tr><th>{t('Nhà tài trợ')}</th><th>{t('Số tiền')}</th><th>{t('Phương thức')}</th><th>{t('Trạng thái / thao tác')}</th></tr></thead>
    <tbody>{rows.map((row) => <tr key={row.id}>
      <td>{partyName(row.donor)}<div className="small muted">{row.note}</div></td>
      <td>{fmtMoney(row.amount)}</td>
      <td>{t(methods.find(([value]) => value === row.method)?.[1] || row.method) || '—'}</td>
      <td><span className="badge warning">{statusLabel(row.status || '')}</span>{row.status === 'pledged' && canReceive && <button className="btn btn-primary btn-sm u-ml-8" disabled={Boolean(busy)} onClick={() => onReceive(row)}>{t('Xác nhận đã nhận')}</button>}</td>
    </tr>)}</tbody>
  </table></div>;
}
