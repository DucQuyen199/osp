import { addDecimals, multiplyDecimals, roundDecimal } from '../../../lib/decimal.ts';
import type { RecordRow } from '../../../types/erp.ts';

export interface PosCartItem {
  product: RecordRow;
  uom: string;
  qty: string;
}

export interface PosLineAmounts {
  net: string;
  tax: string;
  total: string;
}

export interface PosTotalsSummary {
  subtotal: string;
  tax: string;
  total: string;
  lines: PosLineAmounts[];
}

function lineAmounts(
  { product, uom, qty }: PosCartItem,
  units: Map<string, RecordRow>,
  taxes: Map<string, RecordRow>,
): PosLineAmounts {
  const unit = units.get(uom);
  const ratio = unit?.base_uom ? unit.ratio || 0 : 1;
  const unitPrice = multiplyDecimals([product.price || 0, ratio]);
  const net = roundDecimal(multiplyDecimals([qty, unitPrice]), 4);
  const taxRate = taxes.get(product.tax as string)?.rate || 0;
  const tax = roundDecimal(multiplyDecimals([net, taxRate, '0.01']), 4);
  return { net, tax, total: roundDecimal(addDecimals([net, tax]), 4) };
}

export function calculatePosTotals(
  cart: PosCartItem[],
  units: Map<string, RecordRow>,
  taxes: Map<string, RecordRow>,
): PosTotalsSummary {
  const lines = cart.map((line) => lineAmounts(line, units, taxes));
  return {
    subtotal: addDecimals(lines.map((line) => line.net)),
    tax: addDecimals(lines.map((line) => line.tax)),
    total: addDecimals(lines.map((line) => line.total)),
    lines,
  };
}
