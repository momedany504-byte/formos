// Instant AR/EN toggle — used in Onboarding, Navbar, and Settings (§3.1).
// Switches dir/lang with zero reload; layout uses logical properties so nothing breaks.

import { useLang } from '../i18n/useLang';
import { applyDir } from '../i18n/dirManager';

export function LanguageToggle({ compact = false }: { compact?: boolean }) {
  const { lang, setLang, t } = useLang();
  const toggle = () => {
    const next = lang === 'ar' ? 'en' : 'ar';
    setLang(next);
    applyDir(next);
  };
  return (
    <button
      onClick={toggle}
      className="chip"
      style={{ cursor: 'pointer', fontSize: compact ? '0.7rem' : '0.8rem' }}
      aria-label={t('common.language')}
      title={t('common.language')}
    >
      <span style={{ color: 'var(--accent-data)' }}>{lang === 'ar' ? 'EN' : 'ع'}</span>
      {!compact && <span>{lang === 'ar' ? 'English' : 'العربية'}</span>}
    </button>
  );
}