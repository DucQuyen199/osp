import { addDecimals, multiplyDecimals, roundDecimal } from '../../../lib/decimal.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';

export interface RestaurantCartLine {
  product?: RecordRow;
  qty: DecimalLike;
}

export function estimateRestaurantSubtotal(cart: RestaurantCartLine[]): string {
  const lineTotals = cart.map(({ product, qty }) => roundDecimal(multiplyDecimals([product?.price || 0, qty]), 4));
  return addDecimals(lineTotals);
}

export function restaurantLineTotal(line: RecordRow): DecimalLike {
  return line.line_total ?? multiplyDecimals([line.price || 0, line.qty || 0]);
}
