import { addDecimals, compareDecimals, roundDecimal } from '../../../lib/decimal.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export interface DeliveryLine {
  product?: string;
  productName?: string;
  name?: string;
  uom?: string;
  uom_name?: string;
  qty?: DecimalLike;
  price?: DecimalLike;
  effective_discount_pct?: DecimalLike;
  discount_pct?: DecimalLike;
  tax?: string;
  tax_rate?: DecimalLike;
  [key: string]: unknown;
}

const DELIVERY_TOLERANCE = '0.000001';

export function isDeliveredShort(receivedQty: DecimalLike | null | undefined, shippedQty: DecimalLike | null | undefined): boolean {
  try { return compareDecimals(addDecimals([receivedQty || 0, DELIVERY_TOLERANCE]), shippedQty || 0) < 0; } catch { return false; }
}

export function isDeliveredWithinLimit(receivedQty: DecimalLike | null | undefined, shippedQty: DecimalLike | null | undefined): boolean {
  try { return compareDecimals(receivedQty || 0, shippedQty || 0) <= 0; } catch { return false; }
}

export function sameDeliveryLine(left: DeliveryLine, right: DeliveryLine): boolean {
  try {
    const discountPct = (line: DeliveryLine): DecimalLike => line.effective_discount_pct ?? line.discount_pct ?? 0;
    return left.product === right.product
      && (left.uom || '') === (right.uom || '')
      && roundDecimal(left.price || 0, 2) === roundDecimal(right.price || 0, 2)
      && compareDecimals(discountPct(left), discountPct(right)) === 0
      && (left.tax || '') === (right.tax || '')
      && compareDecimals(left.tax_rate || 0, right.tax_rate || 0) === 0;
  } catch { return false; }
}
