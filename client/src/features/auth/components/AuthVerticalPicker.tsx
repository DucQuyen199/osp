import type { TranslateFn } from '../../../types/erp.ts';
import { moduleName } from '../../../lib/i18n.ts';

interface AuthModuleItem {
  id: string;
  name: string;
}

export interface AuthVerticalItem {
  id: string;
  name: string;
  description: string;
  modules: string[];
  industryModules?: string[];
}

export interface AuthVerticalPickerProps {
  verticals?: AuthVerticalItem[];
  modules?: AuthModuleItem[];
  value?: string;
  onChange: (value: string) => void;
  t: TranslateFn;
}

/** Controlled industry selection for tenant signup. */
export default function AuthVerticalPicker({ verticals = [], modules = [], value = '', onChange, t }: AuthVerticalPickerProps) {
  const selected = verticals.find((item) => item.id === value);
  const moduleNames = new Map(modules.map((module) => [module.id, module.name]));
  const featuredModules = (selected?.industryModules || []).slice(0, 6).map((id) => ({
    id,
    name: moduleNames.get(id) || id,
  }));
  return <fieldset className="field">
    <legend className="label">{t('1. Chọn ngành của bạn')}</legend>
    <div className="vertical-grid" role="group" aria-label={t('Chọn ngành')}>
      <button className="vertical-card" type="button" aria-pressed={!value} onClick={() => onChange('')}>
        <strong>{t('Tự chọn module')}</strong><span>{t('Bắt đầu gọn, bật thêm sau')}</span>
      </button>
      {verticals.map((item) => <button className="vertical-card" key={item.id} type="button"
        aria-pressed={value === item.id} title={t(item.description)} onClick={() => onChange(item.id)}>
        <strong>{t(item.name)}</strong><span>{item.modules.length} {t('module')}</span>
      </button>)}
    </div>
    <div aria-live="polite">
      <p className="hint">{t(selected?.description || 'Chỉ có dữ liệu gốc. Bạn bật thêm module trong Cài đặt.')}</p>
      {featuredModules.length > 0 && <div className="vertical-module-preview">
        <span className="small muted">{t('Các module ngành được bật')}</span>
        <ul>{featuredModules.map((module) => <li key={module.id}>{moduleName(module.id, module.name)}</li>)}</ul>
      </div>}
    </div>
  </fieldset>;
}
