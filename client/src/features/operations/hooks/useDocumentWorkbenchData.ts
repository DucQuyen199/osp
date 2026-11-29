import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, TranslateFn } from '../../../types/erp.ts';
import documentsEnglish from '../documents.en.ts';

export interface DocumentAttachment {
  id: string;
  documentVersion: number;
  fileName: string;
  sizeBytes: number;
  sha256: string;
  createdAt?: string;
}

export interface DocumentWorkbenchDataState {
  folders: RecordRow[];
  documents: RecordRow[];
  signatures: RecordRow[];
}

const t: TranslateFn = (text) => uiTextWith(text, documentsEnglish);
const itemsOf = <T = RecordRow>(response: ListResponse<T> | null | undefined): T[] =>
  Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyData = (): DocumentWorkbenchDataState => ({ folders: [], documents: [], signatures: [] });
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

/** Loads document folders, records, signature requests, and attachment version metadata independently. */
export function useDocumentWorkbenchData(attachmentBase: (documentId: string) => string) {
  const [data, setData] = useState<DocumentWorkbenchDataState>(emptyData);
  const [attachments, setAttachments] = useState<DocumentAttachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestLoad = useLatestRequest();
  const latestAttachmentLoad = useLatestRequest();

  const load = useCallback(async (quiet = false): Promise<void> => {
    const isLatest = latestLoad();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        folders: can('document.folder.read') ? loadAllResponse('document.folder') : Promise.resolve(emptyResponse()),
        documents: can('document.document.read') ? loadAllResponse('document.document') : Promise.resolve(emptyResponse()),
        signatures: can('document.signature_request.read') ? loadAllResponse('document.signature_request') : Promise.resolve(emptyResponse()),
      }, { folders: emptyResponse(), documents: emptyResponse(), signatures: emptyResponse() });
      if (!isLatest()) return;
      const folders = itemsOf(reads.folders).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi'));
      const documents = itemsOf(reads.documents).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
      setData({ folders, documents, signatures: itemsOf(reads.signatures) });
      if (errors.length) setError(errors.map((reason) => t(errorMessage(reason, 'Không tải được thư viện tài liệu.'))).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(t(errorMessage(reason, 'Không tải được thư viện tài liệu.')));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestLoad]);

  const loadAttachments = useCallback(async (documentId: string): Promise<void> => {
    const isLatest = latestAttachmentLoad();
    if (!documentId || !can('document.document.read')) {
      if (isLatest()) setAttachments([]);
      return;
    }
    try {
      const nextAttachments = itemsOf<DocumentAttachment>(await api<ListResponse<DocumentAttachment>>(attachmentBase(documentId)));
      if (isLatest()) setAttachments(nextAttachments);
    } catch (reason) {
      if (isLatest()) setError(t(errorMessage(reason, 'Không tải được lịch sử phiên bản tệp.')));
    }
  }, [attachmentBase, latestAttachmentLoad]);

  useEffect(() => { load(); }, [load]);

  return { ...data, attachments, loading, error, setError, load, loadAttachments };
}
