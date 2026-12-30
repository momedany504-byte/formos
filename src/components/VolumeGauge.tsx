// MEV/MAV/MRV weekly-volume gauge per muscle (§9.2). Colors from tokens.

import { volumeLandmarks, volumeStatus, type ExperienceLevel } from '../engines/fatigueEngine';
import { useLang } from '../i18n/useLang';

const STATUS_COLOR: Record<string, string> = {
  below_mev: 'var(--accent-warn)',
  in_band: 'var(--accent-ok)',
  above_mav: 'var(--accent-warn)',
  above_mrv: 'var(--accent-error)',
};

export function VolumeGauge({
  muscleName,
  sets,
  level,
}: {
  muscleName: string;
  sets: number;
  level: ExperienceLevel;
}) {
  const { t, fmt } = useLang();
  const lm = volumeLandmarks(level);
  const status = volumeStatus(sets, lm);
  const max = lm.mrv * 1.15;
  const pct = Math.min(100, (sets / max) * 100);
  const mevPct = (lm.mev / max) * 100;
  const mavPct = (lm.mav / max) * 100;

  return (
    <div className="stack" style={{ gap: 2 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="cell-wrap" style={{ fontSize: '0.8rem' }}>{muscleName}</span>
        <span className="num" style={{ fontSize: '0.8rem', color: STATUS_COLOR[status] }}>
          {fmt(sets)} / {fmt(lm.mav)}
        </span>
      </div>
      <div
        style={{
          position: 'relative',
          height: 8,
          borderRadius: 4,
          background: 'var(--border)',
          overflow: 'hidden',
        }}
        role="meter"
        aria-valuenow={sets}
        aria-valuemin={0}
        aria-valuemax={lm.mrv}
        aria-label={`${muscleName} ${t('dashboard.weeklyVolume')}`}
      >
        <div style={{ position: 'absolute', insetInlineStart: 0, top: 0, bottom: 0, width: `${pct}%`, background: STATUS_COLOR[status] }} />
        <div style={{ position: 'absolute', insetInlineStart: `${mevPct}%`, top: 0, bottom: 0, width: 1, background: 'rgba(255,255,255,0.5)' }} />
        <div style={{ position: 'absolute', insetInlineStart: `${mavPct}%`, top: 0, bottom: 0, width: 1, background: 'rgba(255,255,255,0.5)' }} />
      </div>
      {status === 'below_mev' && (
        <span style={{ fontSize: '0.68rem', color: 'var(--accent-warn)' }}>{t('dashboard.belowMEV')}</span>
      )}
      {status === 'above_mrv' && (
        <span style={{ fontSize: '0.68rem', color: 'var(--accent-error)' }}>{t('dashboard.aboveMRV')}</span>
      )}
    </div>
  );
}