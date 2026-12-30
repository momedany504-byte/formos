import { volumeLandmarks, volumeStatus, type ExperienceLevel } from '../engines/fatigueEngine';
import { useLang } from '../i18n/useLang';
import { glow } from './glow';

const STATUS_COLOR: Record<string, string> = {
  below_mev: 'var(--accent-warn)',
  in_band: 'var(--accent-ok)',
  above_mav: 'var(--accent-warn)',
  above_mrv: 'var(--accent-error)',
};

type Props = { muscleName: string; sets: number; level: ExperienceLevel };

export function VolumeBar({ muscleName, sets, level }: Props) {
  const { t, fmt } = useLang();
  const lm = volumeLandmarks(level);
  const status = volumeStatus(sets, lm);
  const max = lm.mrv * 1.15;
  const pct = Math.min(100, (sets / max) * 100);
  const mevPct = (lm.mev / max) * 100;
  const mavPct = (lm.mav / max) * 100;

  return (
    <div className="card-glow stack" style={{ gap: 6, ...glow(STATUS_COLOR[status]) }}>
      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
        <span className="cell-wrap" style={{ fontSize: '0.8rem' }}>{muscleName}</span>
        {/* Numeric ratio always LTR so RTL UI never reverses "sets / target". */}
        <span dir="ltr" className="num-ratio" style={{ fontSize: '0.8rem', color: STATUS_COLOR[status], fontWeight: 700 }}>
          {fmt(sets)} / {fmt(lm.mav)}
        </span>
      </div>
      <div className="segmented-band" style={{ height: 8 }}>
        <div className="segment segment-mev" style={{ width: `${mevPct}%` }} />
        <div className="segment segment-mav" style={{ insetInlineStart: `${mevPct}%`, width: `${mavPct - mevPct}%` }} />
        <div className="segment segment-mrv" style={{ insetInlineStart: `${mavPct}%`, width: `${lm.mrv / max * 100 - mavPct}%` }} />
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
      <span
        style={{ fontSize: '0.65rem' }}
        className={status === 'below_mev' ? '' : status === 'above_mrv' ? '' : ''}
      >
        {status === 'below_mev' ? t('dashboard.belowMEV') : status === 'above_mrv' ? t('dashboard.aboveMRV') : t('dashboard.recovery.ready')}
      </span>
    </div>
  );
}
