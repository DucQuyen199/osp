import { multiplyDecimals, roundDecimal } from '../../../lib/decimal.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export function estimateTimeEntryAmount(
  hours: DecimalLike | null | undefined,
  hourlyRate: DecimalLike | null | undefined,
): string {
  return roundDecimal(multiplyDecimals([hours || 0, hourlyRate || 0]), 2);
}
