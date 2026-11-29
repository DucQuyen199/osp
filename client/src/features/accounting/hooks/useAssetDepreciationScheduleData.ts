import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export interface AssetDepreciationSchedulePeriod {
  period: string;
  draftExists?: boolean;
  amount: DecimalLike;
  accumulatedDepreciation: DecimalLike;
  bookValue: DecimalLike;
}

export interface AssetDepreciationScheduleAsset {
  assetId: string;
  code: string;
  name: string;
  schedule?: AssetDepreciationSchedulePeriod[];
}

export interface AssetDepreciationScheduleReport {
  assetCount?: number;
  from?: string;
  to?: string;
  totalProjected?: DecimalLike;
  asOf: string;
  scheduleRows?: number;
  assets?: AssetDepreciationScheduleAsset[];
}

export interface UseAssetDepreciationScheduleDataResult {
  report: AssetDepreciationScheduleReport | null;
  error: string;
  loading: boolean;
  load: () => Promise<void>;
}

/** Loads projected fixed-asset depreciation schedule data with stale-request protection. */
export function useAssetDepreciationScheduleData(months: string): UseAssetDepreciationScheduleDataResult {
  const [report, setReport] = useState<AssetDepreciationScheduleReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const latestRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isLatest = latestRequest();
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ months });
      const { data, errors } = await loadIndependentData(
        { report: api<AssetDepreciationScheduleReport>(`${tenantPath('/reports/asset/depreciation-schedule')}?${params}`) },
        { report: null },
      );
      if (!isLatest()) return;
      if (errors.length) {
        const firstError = errors[0] as { message?: string } | undefined;
        setReport(null);
        setError(firstError?.message || uiText('Không tải được lịch khấu hao tài sản.'));
      } else {
        setReport(data.report);
      }
    } catch (reason) {
      if (isLatest()) {
        setReport(null);
        setError((reason as { message?: string })?.message || uiText('Không tải được lịch khấu hao tài sản.'));
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [months, latestRequest]);

  useEffect(() => { void load(); }, [load]);

  return { report, error, loading, load };
}
