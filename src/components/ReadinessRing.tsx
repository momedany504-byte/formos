import { useLang } from '../i18n/useLang';

/* Readiness multiplier 0.8 / 1.0 / 1.2 → score 0–100. */
export function ReadinessRing({ multiplier, size = 120 }: { multiplier: number; size?: number }) {
  const { t } = useLang();
  const score = Math.round(((multiplier - 0.8) / 0.4) * 100);
  const color = multiplier >= 1.2 ? 'var(--accent-ok)' : multiplier <= 0.8 ? 'var(--accent-error)' : 'var(--accent-data)';
  const r = 42;
  const stroke = 8;
  const circumference = 2 * Math.PI * r;
  const offset = circumference - (score / 100) * circumference;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.5rem' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: 'rotate(-90deg)' }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="color-mix(in srgb, var(--border) 60%, black)"
          strokeWidth={stroke}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          style={{ strokeDasharray: circumference, strokeDashoffset: offset, transition: 'stroke-dashoffset 0.6s ease' }}
        />
      </svg>
      <div style={{ textAlign: 'center' }}>
        <div className="num" style={{ fontSize: '1.5rem', fontWeight: 800 }}>
          {score}
        </div>
        <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t('dashboard.readiness')}</div>
      </div>
    </div>
  );
}
