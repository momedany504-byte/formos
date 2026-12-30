// Credits & Licenses (§7.4) — AR/EN. Includes the pre-launch LICENSE-verification
// reminder. Also mirrored as a visible comment in README.md.

import { useLang } from '../i18n/useLang';

// NOTE (pre-launch checklist): verify the exact LICENSE files in each source repo
// (Z-Anatomy, free-exercise-db, @fontsource, lucide, and every npm dependency below)
// before public launch.

const LIBS: { name: string; license: string }[] = [
  { name: 'React 18', license: 'MIT' },
  { name: 'Vite', license: 'MIT' },
  { name: 'TypeScript', license: 'Apache-2.0' },
  { name: 'Tailwind CSS', license: 'MIT' },
  { name: '@react-three/fiber', license: 'MIT' },
  { name: '@react-three/drei', license: 'MIT' },
  { name: 'three.js', license: 'MIT' },
  { name: 'Zustand', license: 'MIT' },
  { name: 'Dexie (IndexedDB)', license: 'Apache-2.0' },
  { name: 'Fuse.js', license: 'MIT' },
  { name: 'pako (gzip)', license: 'MIT' },
  { name: 'qrcode', license: 'MIT' },
  { name: 'lucide-react (icons)', license: 'ISC' },
  { name: 'react-router', license: 'MIT' },
  { name: 'vite-plugin-pwa', license: 'MIT' },
  { name: 'Vitest', license: 'MIT' },
];

export function Credits() {
  const { t, lang } = useLang();
  return (
    <div className="stack" style={{ maxWidth: 640, marginInline: 'auto' }}>
      <h1 style={{ fontSize: '1.15rem', fontWeight: 800 }}>{t('credits.title')}</h1>

      <div className="card" style={{ borderColor: 'var(--accent-warn)' }}>
        <p style={{ fontSize: '0.8rem', color: 'var(--accent-warn)' }}>⚠ {t('credits.reminder')}</p>
      </div>

      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>3D & Data</h2>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }} className="cell-wrap">
          {t('credits.zanatomy')}
        </p>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }} className="cell-wrap">
          {t('credits.freeExerciseDb')}
        </p>
      </div>

      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('credits.fonts')} · {t('credits.icons')}</h2>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t('credits.fonts')}</p>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t('credits.icons')}</p>
      </div>

      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('credits.libs')}</h2>
        <table style={{ width: '100%', fontSize: '0.75rem', borderCollapse: 'collapse' }}>
          <tbody>
            {LIBS.map((l) => (
              <tr key={l.name} style={{ borderBottom: '1px solid var(--border)' }}>
                <td style={{ padding: '4px 0' }}>{l.name}</td>
                <td className="num" style={{ padding: '4px 0', color: 'var(--text-muted)' }}>{l.license}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textAlign: 'center', paddingBottom: 12 }}>
        {t('credits.costNote')}
        {lang === 'ar' ? '' : ''}
      </p>
    </div>
  );
}