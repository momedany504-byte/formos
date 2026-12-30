import { useCallback } from 'react';
import { useI18nStore } from './store';
import { applyDir } from './dirManager';
import { en, type DictKey } from './dictionaries/en';
import { ar } from './dictionaries/ar';
import type { Bi, Lang } from '../types';

const dicts: Record<Lang, Record<DictKey, string>> = { en, ar };

/** Reactive translation hook. Missing keys are a compile error (DictKey). */
export function useLang() {
  const lang = useI18nStore((s) => s.lang);
  const numerals = useI18nStore((s) => s.numerals);
  const setLang = useI18nStore((s) => s.setLang);
  const setNumerals = useI18nStore((s) => s.setNumerals);

  const t = useCallback(
    (key: DictKey): string => dicts[lang][key] ?? dicts.en[key] ?? key,
    [lang],
  );
  /** Pick the active side of a bilingual (Bi) data value. */
  const bi = useCallback((v: Bi): string => (v ? v[lang] : ''), [lang]);
  /** Locale-aware number formatting; numerals toggle chooses Latin vs Arabic digits. */
  const fmt = useCallback(
    (n: number, opts?: Intl.NumberFormatOptions): string =>
      new Intl.NumberFormat(numerals === 'arab' ? 'ar-EG' : 'en-US', opts).format(n),
    [numerals],
  );
  const dir = lang === 'ar' ? 'rtl' : 'ltr';

  return { lang, numerals, setLang, setNumerals, t, bi, fmt, dir, isRtl: dir === 'rtl' };
}

export { applyDir };