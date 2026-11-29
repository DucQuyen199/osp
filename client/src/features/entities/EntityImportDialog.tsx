import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, api, session, tenantPath } from '../../lib/api.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../lib/idempotency.ts';
import { uiTextWith } from '../../lib/i18n.ts';
import { entityLabel } from '../../lib/state.ts';
import type { TranslateFn } from '../../types/erp.ts';
import importEnglish from './import.en.ts';

const t: TranslateFn = (text) => uiTextWith(text, importEnglish);

interface ImportRowError {
  row: number;
  message: string;
}

interface ImportResponse {
  imported: number;
}

export interface EntityImportDialogProps {
  qname: string;
  onClose?: () => void;
  onDone?: (result: ImportResponse) => void;
}

export default function EntityImportDialog({ qname, onClose, onDone }: EntityImportDialogProps) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const fileInput = useRef<HTMLInputElement | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [errors, setErrors] = useState<ImportRowError[]>([]);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal();
    fileInput.current?.focus();
    return () => { if (node?.open) node.close(); };
  }, []);

  const close = (): void => { dialog.current?.close(); onClose?.(); };

  const upload = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setErrors([]);
    setMessage('');
    setSuccess(false);
    if (!file) {
      setMessage(t('Chọn một tệp CSV trước.'));
      return;
    }
    setSaving(true);
    try {
      const csv = await file.text();
      const scope = `${session.current()?.tenantId || ''}:import:${qname}`;
      const { key, fingerprint } = getPersistentIdempotencyRequest(scope, JSON.stringify(['csv', csv]));
      const result = await api<ImportResponse>(tenantPath(`/import/${qname.replace('.', '/')}`), {
        method: 'POST', body: csv, headers: { 'content-type': 'text/csv', 'idempotency-key': key },
      });
      clearPersistentIdempotencyRequest(scope, fingerprint);
      setSuccess(true);
      setMessage(`${t('Đã nhập')} ${result.imported} ${t('dòng.')}`);
      onDone?.(result);
    } catch (reason: any) {
      const details = reason instanceof ApiError ? (reason.details as { errors?: ImportRowError[] } | undefined) : undefined;
      const rowErrors = Array.isArray(details?.errors) ? details.errors : [];
      setErrors(rowErrors.slice(0, 20));
      setMessage(rowErrors.length
        ? `${t('Không nhập được — chưa ghi dòng nào')}${rowErrors.length > 20 ? ` (${rowErrors.length - 20} ${t('lỗi khác chưa hiển thị')})` : ''}.`
        : t(reason?.message || 'Không nhập được tệp CSV.'));
    } finally {
      setSaving(false);
    }
  };

  return <dialog ref={dialog} className="modal" aria-labelledby="entity-import-title" onCancel={(event) => { event.preventDefault(); close(); }}>
    <form onSubmit={upload} noValidate>
      <div className="modal-body stack">
        <h2 id="entity-import-title">{t('Nhập {entity} từ CSV').replace('{entity}', t(entityLabel(qname).toLowerCase()))}</h2>
        <p className="muted small">{t('Dòng đầu là tên cột (khớp tên trường, ví dụ name, phone). Nhập theo kiểu tất-cả-hoặc-không: có lỗi thì không dòng nào được ghi. Dữ liệu nhập không kích hoạt các bước tự động.')}</p>
        <div className="field">
          <label htmlFor="entity-import-file">{t('Tệp CSV (UTF-8)')}</label>
          <input ref={fileInput} id="entity-import-file" className="input" type="file" accept=".csv,text/csv" onChange={(event) => setFile(event.target.files?.[0] || null)} />
        </div>
        {message && <div className={`alert ${success ? 'success' : 'danger'}`} role={success ? 'status' : 'alert'}>{message}</div>}
        {errors.length > 0 && <ul className="error-list">{errors.map((error, index) => <li key={`${error.row}:${index}`}>{t('Dòng')} {error.row}: {error.message}</li>)}</ul>}
      </div>
      <div className="modal-foot">
        <button className="btn" type="button" disabled={saving} onClick={close}>{t('Đóng')}</button>
        <button className="btn btn-primary" type="submit" disabled={saving}>{saving ? t('Đang nhập…') : t('Nhập')}</button>
      </div>
    </form>
  </dialog>;
}
