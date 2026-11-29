import { multiplyDecimals, roundDecimal } from '../../../lib/decimal.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';

export function repairQuoteLineTotal(
  price: DecimalLike | null | undefined,
  unitRatio: DecimalLike | null | undefined,
  qty: DecimalLike | null | undefined,
): string {
  return roundDecimal(multiplyDecimals([price || 0, unitRatio || 1, qty || 0]), 4);
}

export function storedRepairLineTotal(line: RecordRow): DecimalLike {
  return line.line_total ?? repairQuoteLineTotal(line.price, 1, line.qty);
}
