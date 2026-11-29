import { absDecimal, addDecimals, compareDecimals, minDecimal, subtractDecimals } from '../../../lib/decimal.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export interface AdjustmentRefundableInput {
  noteTotal: DecimalLike | null | undefined;
  paidAmounts: Array<DecimalLike | null | undefined>;
  adjustmentTotals: Array<DecimalLike | null | undefined>;
  documentTotal: DecimalLike | null | undefined;
  refundAmounts: Array<DecimalLike | null | undefined>;
}

export interface AdjustmentRefundableResult {
  alreadyRefunded: string;
  refundable: string;
}

export function calculateAdjustmentRefundable({
  noteTotal,
  paidAmounts,
  adjustmentTotals,
  documentTotal,
  refundAmounts,
}: AdjustmentRefundableInput): AdjustmentRefundableResult {
  const alreadyRefunded = addDecimals(refundAmounts.map((amount) => absDecimal(amount || 0)));
  const collected = addDecimals([
    addDecimals(paidAmounts),
    addDecimals(adjustmentTotals),
    subtractDecimals(0, documentTotal || 0),
  ]);
  const availableCredit = compareDecimals(collected, 0) > 0 ? collected : '0';
  const remainingOnNote = subtractDecimals(noteTotal || 0, alreadyRefunded);
  const refundable = compareDecimals(remainingOnNote, 0) > 0
    ? minDecimal(remainingOnNote, availableCredit)
    : '0';
  return { alreadyRefunded, refundable };
}
