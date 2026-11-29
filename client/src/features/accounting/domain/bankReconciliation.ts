import { absDecimal, addDecimals, compareDecimals, subtractDecimals } from '../../../lib/decimal.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export interface BankJournalLine {
  account?: string;
  debit?: DecimalLike | null;
  credit?: DecimalLike | null;
}

export interface BankStatementHeader {
  id?: string;
  opening_balance?: DecimalLike | null;
  closing_balance?: DecimalLike | null;
}

export interface BankStatementLineInput {
  direction?: string;
  amount?: DecimalLike | null;
  status?: string;
}

export interface StatementTotals {
  credits: string;
  debits: string;
  matched: number;
  ignored: number;
  unmatched: number;
  calculated: string;
  difference: string;
}

export function amountsEqualWithin(
  left: DecimalLike | null | undefined,
  right: DecimalLike | null | undefined,
  tolerance: DecimalLike = '0.005',
): boolean {
  return compareDecimals(absDecimal(subtractDecimals(left || 0, right || 0)), tolerance) <= 0;
}

export function calculateBankNet(lines: BankJournalLine[] | null | undefined, accountId: string | undefined): string {
  return addDecimals((lines || [])
    .filter((line) => line.account === accountId)
    .map((line) => subtractDecimals(line.debit || 0, line.credit || 0)));
}

export function calculateStatementTotals(
  statement: BankStatementHeader | null | undefined,
  lines: BankStatementLineInput[],
): StatementTotals {
  const credits = addDecimals(lines.filter((line) => line.direction === 'credit').map((line) => line.amount));
  const debits = addDecimals(lines.filter((line) => line.direction === 'debit').map((line) => line.amount));
  const matched = lines.filter((line) => line.status === 'matched').length;
  const ignored = lines.filter((line) => line.status === 'ignored').length;
  const calculated = addDecimals([statement?.opening_balance || 0, credits, subtractDecimals(0, debits)]);
  return {
    credits,
    debits,
    matched,
    ignored,
    unmatched: lines.length - matched - ignored,
    calculated,
    difference: subtractDecimals(statement?.closing_balance || 0, calculated),
  };
}
