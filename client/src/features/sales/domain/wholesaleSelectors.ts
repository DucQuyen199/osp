import { absDecimal, addDecimals, compareDecimals, minDecimal, multiplyDecimals, subtractDecimals, roundDecimal } from '../../../lib/decimal.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';

export interface WholesaleCartLine {
  product: RecordRow;
  qty: string;
  uom?: string;
}

export interface WholesaleEligibleReturnLine {
  key: string;
  product: string;
  price: DecimalLike;
  uom?: string;
  uom_name?: string;
  discount_pct: DecimalLike;
  tax: string | null;
  tax_rate: DecimalLike;
  ordered: string;
  name: string;
  eligible: string;
  remaining: string;
}

export interface WholesaleRemainingShipmentLine {
  key: string;
  product: string;
  price: DecimalLike;
  uom?: string;
  uom_name?: string;
  ordered: string;
  remaining: string;
}

const linesOf = (document: RecordRow | null | undefined): RecordRow[] =>
  Array.isArray(document?.lines) ? (document.lines as RecordRow[]) : [];
const quantitySum = (lines: RecordRow[]): string =>
  lines.reduce((sum, line) => addDecimals([sum, line.qty || 0]), '0');
const priceKey = (price: DecimalLike | null | undefined): string => roundDecimal(price || 0, 2);
const samePrice = (left: DecimalLike | null | undefined, right: DecimalLike | null | undefined): boolean =>
  compareDecimals(absDecimal(subtractDecimals(left || 0, right || 0)), '0.005') <= 0;
const discountOf = (line: RecordRow): DecimalLike => line.effective_discount_pct ?? line.discount_pct ?? 0;
const taxRateOf = (line: RecordRow): DecimalLike => line.tax_rate ?? 0;
const sameReturnTerms = (line: RecordRow, reference: { price: DecimalLike; discount_pct: DecimalLike; tax: string | null; tax_rate: DecimalLike }): boolean =>
  samePrice(line.price, reference.price)
  && compareDecimals(discountOf(line), reference.discount_pct) === 0
  && (line.tax || '') === (reference.tax || '')
  && compareDecimals(taxRateOf(line), reference.tax_rate) === 0;

export function wholesalePrice(
  product: RecordRow,
  uomId: string | undefined,
  selectedList: RecordRow | undefined,
  units: Map<string, RecordRow>,
): string {
  const listItems = (selectedList?.items || []) as RecordRow[];
  const basePrice = listItems.find((item) => item.product === product.id)?.price ?? product.price ?? 0;
  const unit = uomId ? units.get(uomId) : undefined;
  const ratio = unit?.base_uom ? unit.ratio || 0 : 1;
  return multiplyDecimals([basePrice, ratio]);
}

export function estimateWholesaleSubtotal(
  cart: WholesaleCartLine[],
  selectedList: RecordRow | undefined,
  units: Map<string, RecordRow>,
): string {
  const listItems = (selectedList?.items || []) as RecordRow[];
  const amounts = cart.map(({ product, qty, uom }) => {
    const basePrice = listItems.find((item) => item.product === product.id)?.price ?? product.price ?? 0;
    const unit = uom ? units.get(uom) : undefined;
    const ratio = unit?.base_uom ? unit.ratio || 0 : 1;
    return roundDecimal(multiplyDecimals([basePrice, ratio, qty]), 4);
  });
  return addDecimals(amounts);
}

export function eligibleWholesaleReturnLines(
  order: RecordRow,
  shipments: RecordRow[],
  returns: RecordRow[],
  products: Map<string, RecordRow>,
  requiresDelivery: boolean,
): WholesaleEligibleReturnLine[] {
  const groups = new Map<string, Omit<WholesaleEligibleReturnLine, 'eligible' | 'remaining'>>();
  for (const line of linesOf(order)) {
    const product = String(line.product || '');
    const price: DecimalLike = line.price || 0;
    const uom = String(line.uom || products.get(product)?.uom || '');
    const discount_pct = discountOf(line);
    const tax = (line.tax as string | null | undefined) ?? null;
    const tax_rate = taxRateOf(line);
    const key = [product, priceKey(price), uom, discount_pct, tax || '', tax_rate].join(':');
    const current = groups.get(key) || {
      key,
      product,
      price,
      uom: uom || undefined,
      uom_name: line.uom_name as string | undefined,
      discount_pct,
      tax,
      tax_rate,
      ordered: '0',
      name: String(products.get(product)?.name || 'Mặt hàng'),
    };
    current.ordered = addDecimals([current.ordered, line.qty || 0]);
    groups.set(key, current);
  }

  const orderShipments = shipments.filter((shipment) => shipment.source === 'sales_order' && shipment.source_id === order.id);
  return [...groups.values()].map((line) => {
    const delivered = requiresDelivery
      ? quantitySum(orderShipments
        .filter((shipment) => shipment.status === 'delivered')
        .flatMap((shipment) => (shipment.delivered_lines || shipment.lines || []) as RecordRow[])
        .filter((item) => item.product === line.product && (item.uom || '') === (line.uom || '') && sameReturnTerms(item, line)))
      : line.ordered;
    const reserved = quantitySum(returns
      .filter((record) => record.sales_order === order.id && ['submitted', 'approved', 'received'].includes(record.status || ''))
      .flatMap((record) => linesOf(record))
      .filter((item) => item.product === line.product && (item.uom || '') === (line.uom || '') && sameReturnTerms(item, line)));
    const eligible = minDecimal(line.ordered, delivered);
    const remaining = subtractDecimals(eligible, reserved);
    return { ...line, eligible, remaining: compareDecimals(remaining, 0) > 0 ? remaining : '0' };
  }).filter((line) => compareDecimals(line.remaining, 0) > 0);
}

export function remainingWholesaleShipmentLines(
  order: RecordRow,
  shipments: RecordRow[],
  products: Map<string, RecordRow>,
): WholesaleRemainingShipmentLine[] {
  const groups = new Map<string, Omit<WholesaleRemainingShipmentLine, 'remaining'>>();
  for (const line of linesOf(order)) {
    if (['service', 'digital'].includes(String(line.kind || ''))) continue;
    const product = String(line.product || '');
    const price: DecimalLike = line.price || 0;
    const uom = String(line.uom || products.get(product)?.uom || '');
    const key = `${product}:${priceKey(price)}:${uom}`;
    const current = groups.get(key) || {
      key,
      product,
      price,
      uom: uom || undefined,
      uom_name: line.uom_name as string | undefined,
      ordered: '0',
    };
    current.ordered = addDecimals([current.ordered, line.qty || 0]);
    groups.set(key, current);
  }

  const orderShipments = shipments.filter((shipment) => shipment.source === 'sales_order' && shipment.source_id === order.id);
  const reserved = new Map<string, string>();
  for (const shipment of orderShipments.filter((row) => ['created', 'dispatched', 'delivered'].includes(row.status || ''))) {
    const reservedLines = shipment.status === 'delivered' ? ((shipment.delivered_lines || shipment.lines || []) as RecordRow[]) : linesOf(shipment);
    for (const line of reservedLines) {
      const key = `${line.product}:${priceKey(line.price)}:${line.uom || products.get(line.product)?.uom || ''}`;
      reserved.set(key, addDecimals([reserved.get(key) || '0', line.qty || 0]));
    }
  }
  return [...groups.values()].map((line) => {
    const remaining = subtractDecimals(line.ordered, reserved.get(line.key) || '0');
    return { ...line, remaining: compareDecimals(remaining, 0) > 0 ? remaining : '0' };
  }).filter((line) => compareDecimals(line.remaining, '0.000001') > 0);
}
