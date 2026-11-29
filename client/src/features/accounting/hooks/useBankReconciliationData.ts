import { type Dispatch, type SetStateAction, useCallback, useEffect, useState } from 'react';
import { app, can, loadAll, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface UseBankReconciliationDataResult {
  statements: RecordRow[];
  allLines: RecordRow[];
  linesLoading: boolean;
  accounts: Map<string, RecordRow>;
  currencies: Map<string, RecordRow>;
  parties: Map<string, RecordRow>;
  connectors: RecordRow[];
  baseCurrency: RecordRow | undefined;
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
  loadLines: (id: string, quiet?: boolean) => Promise<void>;
}

export function useBankReconciliationData(statementId: string, translate: TranslateFn): UseBankReconciliationDataResult {
  const [statements, setStatements] = useState<RecordRow[]>([]);
  const [allLines, setAllLines] = useState<RecordRow[]>([]);
  const [linesLoading, setLinesLoading] = useState(false);
  const [accounts, setAccounts] = useState<Map<string, RecordRow>>(new Map());
  const [currencies, setCurrencies] = useState<Map<string, RecordRow>>(new Map());
  const [parties, setParties] = useState<Map<string, RecordRow>>(new Map());
  const [connectors, setConnectors] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();
  const beginLineRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const emptyRows = (): RecordRow[] => [];
      const emptyMap = (): Map<string, RecordRow> => new Map();
      const { data, errors } = await loadIndependentData({
        statementRows: can('accounting.bank_statement.read') ? loadAll('accounting.bank_statement') : Promise.resolve(emptyRows()),
        accountMap: can('accounting.account.read') ? loadRefs('accounting.account') : Promise.resolve(emptyMap()),
        currencyMap: can('master-data.currency.read') ? loadRefs('master-data.currency') : Promise.resolve(emptyMap()),
        partyMap: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        connectors: can('integration-hub.connector.read') ? loadAll('integration-hub.connector') : Promise.resolve(emptyRows()),
      }, { statementRows: emptyRows(), accountMap: emptyMap(), currencyMap: emptyMap(), partyMap: emptyMap(), connectors: emptyRows() });
      if (!isCurrent()) return;
      const { statementRows, accountMap, currencyMap, partyMap } = data;
      statementRows.sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || '')));
      setStatements(statementRows);
      setAccounts(accountMap);
      setCurrencies(currencyMap);
      setParties(partyMap);
      setConnectors(data.connectors);
      const firstErr = errors[0] as { message?: string } | undefined;
      setError(firstErr?.message || (errors.length ? translate('Một số dữ liệu đối soát ngân hàng không tải được.') : ''));
    } catch (reason) {
      if (isCurrent()) setError((reason as { message?: string })?.message || translate('Không tải được dữ liệu đối soát ngân hàng.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest, translate]);

  const loadLines = useCallback(async (id: string, quiet = false) => {
    const isCurrent = beginLineRequest();
    if (!id || !can('accounting.bank_statement_line.read')) {
      setAllLines([]);
      setLinesLoading(false);
      return;
    }
    if (!quiet) setLinesLoading(true);
    try {
      const rows = await loadAll('accounting.bank_statement_line', { statement: id });
      if (isCurrent()) setAllLines(rows);
    } catch (reason) {
      if (isCurrent()) setError((reason as { message?: string })?.message || translate('Không tải được các dòng trong sao kê.'));
    } finally {
      if (isCurrent()) setLinesLoading(false);
    }
  }, [beginLineRequest, translate]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { void loadLines(statementId); }, [statementId, loadLines]);

  const baseCurrency = [...currencies.values()].find(
    (currency) => String(currency.code).toUpperCase() === String(app.meta?.settings?.baseCurrency || 'VND').toUpperCase(),
  );
  return { statements, allLines, linesLoading, accounts, currencies, parties, connectors, baseCurrency, loading, error, setError, load, loadLines };
}
