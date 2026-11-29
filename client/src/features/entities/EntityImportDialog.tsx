import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, api, session, tenantPath } from '../../lib/api.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../lib/idempotency.ts';
import { uiTextWith } from '../../lib/i18n.ts';
import { can, entity, entityLabel } from '../../lib/state.ts';
import type { TranslateFn } from '../../types/erp.ts';
import importEnglish from './import.en.ts';

const t: TranslateFn = (text) => uiTextWith(text, importEnglish);

interface ImportRowError {
  row: number;
  message: string;
}

interface ImportResponse {
  imported: number;
  errors?: ImportRowError[];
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
  const [exportingReference, setExportingReference] = useState('');
  const [referenceError, setReferenceError] = useState('');
  const definition = entity(qname);
  const templateFields = (definition?.fields || []).filter((field) =>
    !field.system && !Object.hasOwn(definition?.computed || {}, field.name),
  );
  const requiredFields = templateFields.filter((field) => field.required).map((field) => field.name);
  const referenceFields = templateFields
    .filter((field) => field.type === 'ref')
    .map((field) => ({ name: field.name, qname: field.ref || '' }));
  const referenceEntities = [...new Set(referenceFields.map((field) => field.qname).filter(Boolean))];
  const downloadableReferenceEntities = referenceEntities.filter((referenceQname) => can(`${referenceQname}.read`));
  const enumFields = templateFields
    .filter((field) => field.type === 'enum' && field.options?.length)
    .map((field) => `${field.name}: ${field.options?.join(' | ')}`);

  const downloadTemplate = (): void => {
    if (!templateFields.length) return;
    const header = templateFields.map((field) => field.name).join(',');
    const blob = new Blob([`\uFEFF${header}\r\n`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${qname.replace(/[^a-zA-Z0-9_-]/g, '-')}-template.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };

  const downloadReferenceList = async (referenceQname: string): Promise<void> => {
    setReferenceError('');
    setExportingReference(referenceQname);
    try {
      const response = await api<Response>(tenantPath(`/export/${referenceQname.replace('.', '/')}`), { raw: true });
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = `${referenceQname.replace(/[^a-zA-Z0-9_-]/g, '-')}-lookup.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (reason: any) {
      setReferenceError(t(reason?.message || 'Không tải được danh mục tham chiếu.'));
    } finally {
      setExportingReference('');
    }
  };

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
      const rowErrors = Array.isArray(result.errors) ? result.errors : [];
      if (rowErrors.length) {
        setErrors(rowErrors.slice(0, 20));
        setMessage(`${t('Không nhập được — chưa ghi dòng nào')}${rowErrors.length > 20 ? ` (${rowErrors.length - 20} ${t('lỗi khác chưa hiển thị')})` : ''}.`);
        return;
      }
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
        <p className="muted small">{t('Dòng đầu là tên cột (khớp tên trường, ví dụ name, phone). Nhập theo kiểu tất-cả-hoặc-không: có lỗi thì không dòng nào được ghi. Dữ liệu nhập không kích hoạt các bước tự động. Tối đa 5000 dòng mỗi lần nhập.')}</p>
        <p className="muted small">{t('Cột ref cần ID bản ghi trong cùng tenant; cột enum phải dùng đúng giá trị của trường.')}</p>
        {templateFields.length > 0 && <div className="row wrap">
          <button className="btn btn-sm" type="button" onClick={downloadTemplate}>{t('Tải mẫu CSV')}</button>
          {requiredFields.length > 0 && <span className="small muted">{t('Bắt buộc:')} {requiredFields.join(', ')}</span>}
          <span className="small muted">{t('Mẫu chỉ có hàng tiêu đề; thêm dữ liệu vào các dòng tiếp theo.')}</span>
        </div>}
        {referenceFields.length > 0 && <>
          <p className="small muted">{t('Cột tham chiếu:')} {referenceFields.map((field) => `${field.name} → ${field.qname || '?'}`).join('; ')}</p>
          {can('tenant.export') && downloadableReferenceEntities.length > 0 && <div className="row wrap">
            {downloadableReferenceEntities.map((referenceQname) => <button
              className="btn btn-sm"
              type="button"
              key={referenceQname}
              disabled={Boolean(exportingReference)}
              onClick={() => void downloadReferenceList(referenceQname)}
            >
              {exportingReference === referenceQname ? t('Đang tải danh mục…') : `${t('Tải danh mục tham chiếu CSV (có ID):')} ${entityLabel(referenceQname)}`}
            </button>)}
          </div>}
          {referenceEntities.length > 0 && (!can('tenant.export') || downloadableReferenceEntities.length < referenceEntities.length) && <p className="small muted">{t('Cần quyền xem danh mục và xuất dữ liệu để tải tệp tham chiếu có ID. Hãy nhờ quản trị viên hỗ trợ nếu bạn chưa thấy nút tải.')}</p>}
          {referenceError && <div className="alert danger" role="alert">{referenceError}</div>}
        </>}
        {enumFields.length > 0 && <details className="small muted"><summary>{t('Giá trị hợp lệ cho cột enum')}</summary><ul>{enumFields.map((field) => <li key={field}>{field}</li>)}</ul></details>}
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
