import { addDecimals, multiplyDecimals, roundDecimal } from '../../../lib/decimal.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export interface BoqLineValueInput {
  qty?: DecimalLike | null;
  unit_price?: DecimalLike | null;
}

export function boqLineValue(line: BoqLineValueInput): string {
  return multiplyDecimals([line.qty || 0, line.unit_price || 0]);
}

export function boqTotal(lines: BoqLineValueInput[]): string {
  const unroundedTotal = addDecimals(lines.map((line) => multiplyDecimals([line.qty || 0, line.unit_price || 0])));
  return roundDecimal(unroundedTotal, 2);
}
