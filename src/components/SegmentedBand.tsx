import { useLang } from '../i18n/useLang';
import { volumeLandmarks, volumeStatus, type ExperienceLevel } from '../engines/fatigueEngine';

type BandProps = { sets: number; level: ExperienceLevel; label?: string; size?: 'sm' | 'md' };

export function SegmentedBand({ sets, level, label, size = 'md' }: BandProps) {
  const { t, fmt } = useLang();
  const lm = volumeLandmarks(level);
  const status = volumeStatus(sets, lm);
  const max = lm.mrv * 1.15;
  const pct = Math.min(100, (sets / max) * 100);
  const mevPct = (lm.mev / max) * 100;
  const mavPct = (lm.mav / max) * 100;
  const mrvPct = (lm.mrv / max) * 100;

  const height = size === 'sm' ? 7 : 10;

  return (
    <div className="stack" style={{ gap: 6 }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        {label && (
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600 }}>{label}</span>
        )}
        <span
          className="num"
          style={{
            fontSize: '0.8rem',
            fontWeight: 700,
            color:
              status === 'below_mev' ? 'var(--accent-warn)' : status === 'above_mrv' ? 'var(--accent-error)' : 'var(--accent-ok)',
          }}
        >
          {fmt(sets)}
        </span>
      </div>
      <div className="segmented-band" style={{ height }}>
        <div className="segment segment-mev" style={{ width: `${mevPct}%` }} />
        <div className="segment segment-mav" style={{ insetInlineStart: `${mevPct}%`, width: `${mavPct - mevPct}%` }} />
        <div className="segment segment-mrv" style={{ insetInlineStart: `${mavPct}%`, width: `${mrvPct - mavPct}%` }} />
        <div
          className="segment"
          style={{
            insetInlineStart: `${pct}%`,
            width: '2px',
            background: 'var(--color-text)',
            opacity: 0.9,
            boxShadow: '0 0 8px currentColor',
          }}
        />
      </div>
      <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.62rem', color: 'var(--text-muted)' }}>
        <span>{t('dashboard.mev')}: {fmt(lm.mev)}</span>
        <span>{t('dashboard.mav')}: {fmt(lm.mav)}</span>
        <span>{t('dashboard.mrv')}: {fmt(lm.mrv)}</span>
      </div>
    </div>
  );
}
