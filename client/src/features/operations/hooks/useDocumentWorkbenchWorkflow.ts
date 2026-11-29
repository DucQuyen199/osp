import { type FormEvent, useEffect, useState } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { confirmDialog } from '../../../lib/feedback.ts';
import { app } from '../../../lib/state.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';
import type { DocumentAttachment } from './useDocumentWorkbenchData.ts';

export interface FolderFormState {
  name: string;
  parent: string;
}

export interface DocumentFormState {
  title: string;
  folder: string;
  tags: string;
  owner: string;
}

export interface SignatureFormState {
  signer_name: string;
  signer_email: string;
}

export interface UseDocumentWorkbenchWorkflowParams {
  folderFilter: string;
  folders: RecordRow[];
  selected?: RecordRow;
  selectedId: string;
  setSelectedId: (id: string) => void;
  attachmentBase: (documentId: string) => string;
  load: (quiet?: boolean) => Promise<void>;
  loadAttachments: (documentId: string) => Promise<void>;
  setError: (message: string) => void;
  t: TranslateFn;
}

const emptyFolder: FolderFormState = { name: '', parent: '' };
const emptyDocument: DocumentFormState = { title: '', folder: '', tags: '', owner: '' };
const emptySignature: SignatureFormState = { signer_name: '', signer_email: '' };
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useDocumentWorkbenchWorkflow({
  folderFilter,
  folders,
  selected,
  selectedId,
  setSelectedId,
  attachmentBase,
  load,
  loadAttachments,
  setError,
  t,
}: UseDocumentWorkbenchWorkflowParams) {
  const [folderForm, setFolderForm] = useState<FolderFormState>(emptyFolder);
  const [documentForm, setDocumentForm] = useState<DocumentFormState>(emptyDocument);
  const [signatureForm, setSignatureForm] = useState<SignatureFormState>(emptySignature);
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setDocumentForm((form) => ({ ...form, folder: form.folder || (folderFilter !== 'all' ? folderFilter : ''), owner: form.owner || app.user?.name || '' }));
    setFolderForm((form) => ({ ...form, parent: form.parent || (folderFilter !== 'all' ? folderFilter : '') }));
  }, [folderFilter, folders]);

  async function run(key: string, operation: () => Promise<void>, success: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try {
      await operation(); await load(true); if (selectedId) await loadAttachments(selectedId); if (success) setNotice(t(success));
    } catch (reason) { setError(t(errorMessage(reason, 'Thao tác không thành công.'))); await load(true); }
    finally { setBusy(''); }
  }
  async function createFolder(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('folder:create', async () => {
      await api(dataPath('document.folder'), { method: 'POST', body: { name: folderForm.name.trim(), ...(folderForm.parent ? { parent: folderForm.parent } : {}) } });
      setFolderForm((form) => ({ ...emptyFolder, parent: form.parent }));
    }, 'Đã tạo thư mục.');
  }
  async function createDocument(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('document:create', async () => {
      const created = await api<RecordRow>(dataPath('document.document'), { method: 'POST', body: {
        title: documentForm.title.trim(), ...(documentForm.folder ? { folder: documentForm.folder } : {}),
        ...(documentForm.owner.trim() ? { owner: documentForm.owner.trim() } : {}),
        ...(documentForm.tags.trim() ? { tags: documentForm.tags.split(',').map((tag) => tag.trim()).filter(Boolean) } : {}),
      } });
      setDocumentForm((form) => ({ ...emptyDocument, folder: form.folder, owner: app.user?.name || '' })); setSelectedId(created.id);
    }, 'Đã lập hồ sơ tài liệu.');
  }
  async function upload(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selected || !uploadFile) return;
    if (uploadFile.size > 10 * 1024 * 1024) { setError(t('Tệp vượt quá giới hạn 10 MB.')); return; }
    await run(`${selected.id}:upload`, async () => {
      const response = await api<Response>(attachmentBase(selected.id), { method: 'POST', body: uploadFile, raw: true, headers: {
        'content-type': uploadFile.type || 'application/octet-stream',
        'x-file-name': encodeURIComponent(uploadFile.name),
      } });
      await response.json(); setUploadFile(null);
    }, 'Đã lưu phiên bản tài liệu.');
  }
  async function download(attachment: DocumentAttachment): Promise<void> {
    if (!selected) return;
    try {
      const response = await api<Response>(`${attachmentBase(selected.id)}/${encodeURIComponent(attachment.id)}`, { raw: true });
      const url = URL.createObjectURL(await response.blob());
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = attachment.fileName; anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (reason) { setError(t(errorMessage(reason, 'Không tải được tệp.'))); }
  }
  async function createSignature(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selected) return;
    await run(`${selected.id}:signature`, async () => {
      await api(dataPath('document.signature_request'), { method: 'POST', body: {
        document: selected.id, signer_email: signatureForm.signer_email.trim(),
        ...(signatureForm.signer_name.trim() ? { signer_name: signatureForm.signer_name.trim() } : {}),
      } });
      setSignatureForm(emptySignature);
    }, 'Đã ghi nhận yêu cầu ký cho người ký.');
  }
  async function signatureAction(request: RecordRow, action: 'signed' | 'declined'): Promise<void> {
    await run(`${request.id}:${action}`, () => api(dataPath('document.signature_request', request.id, action), { method: 'POST' }), action === 'signed' ? 'Đã ghi nhận hoàn tất ký.' : 'Đã ghi nhận người ký từ chối.');
  }
  async function removeFolder(folder: RecordRow): Promise<void> {
    if (!await confirmDialog({ title: t('Xóa thư mục'), message: `${t('Xóa thư mục “')}${folder.name}${t('”? Thư mục chỉ xóa được khi không còn dữ liệu bên trong.')}`, danger: true, confirmLabel: t('Xóa thư mục') })) return;
    await run(`${folder.id}:remove`, () => api(dataPath('document.folder', folder.id), { method: 'DELETE' }), 'Đã xóa thư mục.');
  }
  function onUploadFileChange(file: File | null): void {
    setUploadFile(file);
    if (file && file.size > 10 * 1024 * 1024) setError(t('Tệp vượt quá giới hạn 10 MB.'));
    else setError('');
  }

  return {
    folderForm, setFolderForm, documentForm, setDocumentForm, signatureForm, setSignatureForm,
    uploadFile, busy, notice, createFolder, createDocument, upload, download, createSignature,
    signatureAction, removeFolder, onUploadFileChange,
  };
}
