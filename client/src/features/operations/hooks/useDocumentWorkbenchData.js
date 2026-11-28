import { useCallback, useEffect, useState } from 'react';
import { api } from '../../../lib/api.js';
import { uiTextWith } from '../../../lib/i18n.js';
import { can, loadAllResponse, loadIndependentData } from '../../../lib/state.js';
import { useLatestRequest } from '../../../lib/useLatestRequest.js';
import documentsEnglish from '../documents.en.js';

const t = (text) => uiTextWith(text, documentsEnglish);
const itemsOf = (response) => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = () => ({ items: [] });
const emptyData = () => ({ folders: [], documents: [], signatures: [] });

/** Loads document folders, records, signature requests, and attachment version metadata independently. */
export function useDocumentWorkbenchData(attachmentBase) {
  const [data, setData] = useState(emptyData);
  const [attachments, setAttachments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestLoad = useLatestRequest();
  const latestAttachmentLoad = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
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
      if (errors.length) setError(errors.map((reason) => t(reason?.message || 'Không tải được thư viện tài liệu.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(t(reason.message || 'Không tải được thư viện tài liệu.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestLoad]);

  const loadAttachments = useCallback(async (documentId) => {
    const isLatest = latestAttachmentLoad();
    if (!documentId || !can('document.document.read')) {
      if (isLatest()) setAttachments([]);
      return;
    }
    try {
      const nextAttachments = itemsOf(await api(attachmentBase(documentId)));
      if (isLatest()) setAttachments(nextAttachments);
    } catch (reason) {
      if (isLatest()) setError(t(reason.message || 'Không tải được lịch sử phiên bản tệp.'));
    }
  }, [attachmentBase, latestAttachmentLoad]);

  useEffect(() => { load(); }, [load]);

  return { ...data, attachments, loading, error, setError, load, loadAttachments };
}
