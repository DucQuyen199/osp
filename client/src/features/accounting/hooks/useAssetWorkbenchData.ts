import { type Dispatch, type SetStateAction, useCallback, useEffect, useState } from 'react';
import { uiText } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';

const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const itemsOf = <T,>(response: ListResponse<T> | null | undefined): T[] => Array.isArray(response?.items) ? response.items : [];

export interface AssetWorkbenchData {
  assets: RecordRow[];
  depreciations: RecordRow[];
}

const emptyData = (): AssetWorkbenchData => ({ assets: [], depreciations: [] });

export interface UseAssetWorkbenchDataResult extends AssetWorkbenchData {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

export function useAssetWorkbenchData(): UseAssetWorkbenchDataResult {
  const [data, setData] = useState<AssetWorkbenchData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        assets: can('asset.asset.read') ? loadAllResponse('asset.asset') : Promise.resolve(emptyResponse()),
        depreciations: can('asset.depreciation.read') ? loadAllResponse('asset.depreciation') : Promise.resolve(emptyResponse()),
      }, { assets: emptyResponse(), depreciations: emptyResponse() });
      if (!isCurrent()) return;
      const assets = itemsOf(reads.assets).sort((a, b) => String(a.code || '').localeCompare(String(b.code || '')));
      const depreciations = itemsOf(reads.depreciations).sort((a, b) => String(b.period || '').localeCompare(String(a.period || '')));
      setData({ assets, depreciations });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || uiText('Không tải được sổ tài sản.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError((reason as { message?: string })?.message || uiText('Không tải được sổ tài sản.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
