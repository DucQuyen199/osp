import type { RecordRow } from '../types/erp.ts';
import { uiText } from './i18n.ts';

export function taxOptionLabel(tax: RecordRow): string {
  const rate = `${Number(tax.rate) || 0}%`;
  const validFrom = typeof tax.valid_from === 'string' ? tax.valid_from : '';
  const validUntil = typeof tax.valid_until === 'string' ? tax.valid_until : '';
  const validity = validFrom || validUntil
    ? ` · ${validFrom || '…'}–${validUntil || '∞'}`
    : '';
  const applicability = Number(tax.rate) === 8
    ? ` · ${uiText('Chỉ áp dụng cho hàng hóa/dịch vụ đủ điều kiện')}`
    : '';
  return `${String(tax.name || 'Thuế')} (${rate})${validity}${applicability}`;
}
