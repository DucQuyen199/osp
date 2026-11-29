import { useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';
import agricultureEnglish from '../agriculture.en.ts';

const t = (text: string): string => uiTextWith(text, agricultureEnglish);

export interface InputCostReport {
  materialCost?: DecimalLike;
  costPerHectare?: DecimalLike | null;
  byKind?: {
    fertilizer?: DecimalLike;
    pesticide?: DecimalLike;
    seed?: DecimalLike;
    water?: DecimalLike;
  };
}

export interface UseAgricultureInputCostsParams {
  cycleId?: string;
  inputs: RecordRow[];
  enabled: boolean;
}

export function useAgricultureInputCostsData({ cycleId, inputs, enabled }: UseAgricultureInputCostsParams): {
  report: InputCostReport | null;
  error: string;
} {
  const [report, setReport] = useState<InputCostReport | null>(null);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  useEffect(() => {
    const isCurrent = latestRequest();
    if (!cycleId || !enabled) {
      setReport(null);
      setError('');
      return;
    }

    setReport(null);
    setError('');
    api<InputCostReport>(tenantPath(`/reports/agriculture/crop-cycles/${encodeURIComponent(cycleId)}/input-costs`))
      .then((nextReport) => { if (isCurrent()) setReport(nextReport); })
      .catch((reason) => {
        const message = (reason as { message?: string })?.message;
        if (isCurrent()) setError(message || t('Không tải được chi phí vật tư.'));
      });
  }, [cycleId, inputs, enabled, latestRequest]);

  return { report, error };
}
