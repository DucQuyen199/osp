import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export interface BudgetVarianceSummary {
  period?: string;
  expensePlannedTotal: DecimalLike;
  expenseActualTotal: DecimalLike;
  expenseVarianceTotal: DecimalLike;
  revenuePlannedTotal: DecimalLike;
  revenueActualTotal: DecimalLike;
  revenueVarianceTotal: DecimalLike;
  unfavorableLines?: number;
  overBudgetLines?: number;
}

export interface BudgetVarianceLine {
  lineId: string;
  period: string;
  budget: string;
  accountCode: string;
  account: string;
  accountKind: 'revenue' | 'expense' | string;
  budgetStatus: string;
  planned: DecimalLike;
  actual: DecimalLike;
  variance: DecimalLike;
  utilization?: DecimalLike;
}

export interface BudgetVarianceReport extends BudgetVarianceSummary {
  periodSummaries?: BudgetVarianceSummary[];
  lines?: BudgetVarianceLine[];
}

export interface UseBudgetVarianceDataResult {
  report: BudgetVarianceReport | null;
  error: string;
  loading: boolean;
  load: () => Promise<void>;
}

/** Loads budget vs. actual variance report data with stale-request protection. */
export function useBudgetVarianceData(period: string): UseBudgetVarianceDataResult {
  const [report, setReport] = useState<BudgetVarianceReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const latestRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isLatest = latestRequest();
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (period.trim()) params.set('period', period.trim());
      const { data, errors } = await loadIndependentData(
        { report: api<BudgetVarianceReport>(`${tenantPath('/reports/budget/variance')}?${params}`) },
        { report: null },
      );
      if (!isLatest()) return;
      if (errors.length) {
        const firstError = errors[0] as { message?: string } | undefined;
        setReport(null);
        setError(firstError?.message || uiText('Không tải được báo cáo thực hiện ngân sách.'));
      } else {
        setReport(data.report);
      }
    } catch (reason) {
      if (isLatest()) {
        setReport(null);
        setError((reason as { message?: string })?.message || uiText('Không tải được báo cáo thực hiện ngân sách.'));
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [period, latestRequest]);

  useEffect(() => { void load(); }, [load]);

  return { report, error, loading, load };
}
