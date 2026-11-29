import { addDecimals, multiplyDecimals, roundDecimal } from '../../../lib/decimal.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';

export interface FieldServiceLineInput {
  product: string;
  uom?: string;
  qty: DecimalLike;
  price?: DecimalLike;
  uom_ratio?: DecimalLike;
}

export function fieldServiceLineTotal(
  line: FieldServiceLineInput,
  products: Map<string, RecordRow>,
  units: Map<string, RecordRow>,
): string {
  const product = products.get(line.product);
  const price = product?.price ?? line.price ?? 0;
  const ratio = units.get(line.uom || product?.uom)?.ratio ?? line.uom_ratio ?? 1;
  return roundDecimal(multiplyDecimals([line.qty || 0, price, ratio]), 4);
}

export function fieldServiceTotal(
  lines: FieldServiceLineInput[],
  products: Map<string, RecordRow>,
  units: Map<string, RecordRow>,
): string {
  return addDecimals(lines.map((line) => fieldServiceLineTotal(line, products, units)));
}

export function fieldServiceStoredLineTotal(line: RecordRow): string {
  return roundDecimal(multiplyDecimals([line.qty || 0, line.price || 0]), 4);
}
