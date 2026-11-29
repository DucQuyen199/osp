import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export type AttributionModel = 'first_touch' | 'last_touch' | 'linear';

export interface CampaignPerformanceRow {
  id: string;
  name: string;
  channel?: string;
  status: string;
  budget?: DecimalLike;
  actualCost?: DecimalLike;
  leads?: DecimalLike;
  conversions?: DecimalLike;
  conversionRate?: DecimalLike;
  wonDeals?: DecimalLike;
  attributedRevenue?: DecimalLike;
  revenueToSpend?: DecimalLike | null;
}

export interface CampaignPerformanceReport {
  campaignCount?: DecimalLike;
  leadCount?: DecimalLike;
  conversionCount?: DecimalLike;
  conversionRate?: DecimalLike;
  actualCostTotal?: DecimalLike;
  attributedRevenue?: DecimalLike;
  revenueToSpend?: DecimalLike | null;
  campaigns?: CampaignPerformanceRow[];
}

export function useMarketingCampaignPerformanceData(initialModel: AttributionModel = 'first_touch') {
  const [model, setModel] = useState<AttributionModel>(initialModel);
  const [report, setReport] = useState<CampaignPerformanceReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ model });
      const { data: reads, errors } = await loadIndependentData<{ report: CampaignPerformanceReport | null }>(
        { report: api<CampaignPerformanceReport>(tenantPath(`/reports/marketing/campaign-performance?${params}`)) },
        { report: null },
      );
      if (!isCurrent()) return;
      setReport(reads.report);
      if (errors.length) {
        const firstError = errors[0] as { message?: string } | undefined;
        setError(firstError?.message || uiText('Không tải được hiệu quả chiến dịch.'));
      }
    } catch (reason) {
      if (isCurrent()) {
        setReport(null);
        setError((reason as { message?: string })?.message || uiText('Không tải được hiệu quả chiến dịch.'));
      }
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [model, beginRequest]);

  useEffect(() => { load(); }, [load]);

  return { model, setModel, report, error, loading, load };
}
