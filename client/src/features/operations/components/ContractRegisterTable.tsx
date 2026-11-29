import React from 'react';
import { selectableTableRowProps } from '../../../lib/accessibility.ts';
import { fmtDate, fmtMoney, statusLabel, uiTextWith } from '../../../lib/i18n.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';
import contractEnglish from '../contracts.en.ts';

const t: TranslateFn = (text) => uiTextWith(text, contractEnglish);

export interface ContractRegisterTableProps {
  canRead: boolean;
  loading: boolean;
  contracts: RecordRow[];
  selectedId: string;
  onSelect: (id: string) => void;
  partyName: (partyId?: string) => string;
}

export default function ContractRegisterTable({ canRead, loading, contracts, selectedId, onSelect, partyName }: ContractRegisterTableProps) {
  if (!canRead) return <div className="empty">{t('Bạn chưa có quyền xem hợp đồng.')}</div>;
  if (loading) return <div className="skeleton" data-h="row" />;
  if (!contracts.length) return <div className="empty">{t('Không có hợp đồng trong bộ lọc này.')}</div>;

  return <div className="table-wrap">
    <table className="table">
      <thead><tr>
        <th>{t('Hợp đồng / đối tác')}</th><th>{t('Thời hạn')}</th><th>{t('Giá trị')}</th><th>{t('Trạng thái')}</th>
      </tr></thead>
      <tbody>{contracts.map((contract) => <tr
        {...selectableTableRowProps}
        key={contract.id}
        aria-selected={selectedId === contract.id}
        className={[selectedId === contract.id ? 'selected' : '', 'u-pointer'].filter(Boolean).join(' ')}
        onClick={() => onSelect(contract.id)}
      >
        <td><strong>{contract.title}</strong><div className="small muted">{partyName(contract.party)}</div></td>
        <td>{fmtDate(contract.start_date)} – {contract.end_date ? fmtDate(contract.end_date) : t('Không thời hạn')}</td>
        <td>{contract.value != null ? fmtMoney(contract.value) : '—'}</td>
        <td><span className={`badge ${contract.status === 'active' ? 'success' : ['terminated', 'expired'].includes(contract.status || '') ? 'plain' : 'warning'}`}>{statusLabel(contract.status || 'draft')}</span></td>
      </tr>)}</tbody>
    </table>
  </div>;
}
