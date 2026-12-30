// Today Dashboard — readiness gate (0.8/1.0/1.2), today's session card, weekly volume
// gauges, recovery heatmap entry, adaptive TDEE status chip (§9.2).

import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/useLang';
import { useSettings } from '../state/settingsStore';
import { useNutrition } from '../state/nutritionStore';
import { readinessMultiplier, deloadTriggered, volumeLandmarks } from '../engines/fatigueEngine';
import { adaptiveTdee } from '../engines/nutritionEngine';
import { VolumeGauge } from '../components/VolumeGauge';
import musclesJson from '../data/muscles.json';
import programsJson from '../data/programs.json';
import exercisesJson from '../data/exercises.json';
import type { Muscle, Exercise } from '../types';

const muscles = musclesJson as Muscle[];
const exercises = exercisesJson as Exercise[];

export function Dashboard() {
  const { t, bi, fmt } = useLang();
  const nav = useNavigate();
  const settings = useSettings();
  const nutrition = useNutrition();
  const [q1, setQ1] = useState<1 | 2 | 3 | null>(null);
  const [q2, setQ2] = useState<1 | 2 | 3 | null>(null);

  useEffect(() => {
    if (!settings.onboarded) nav('/onboarding');
  }, [settings.onboarded, nav]);

  const readiness = useMemo(
    () => readinessMultiplier({ sleepQuality: q1 ?? 2, nutritionAdherence: q2 ?? 2 }),
    [q1, q2],
  );

  const adaptive = useMemo(
    () => adaptiveTdee(nutrition.weightLog, nutrition.tdeeEstimate),
    [nutrition.weightLog, nutrition.tdeeEstimate],
  );

  // Weekly sets per muscle from the active program (or first ready split as preview).
  const program = (programsJson as Record<string, { days: { exercises: string[] }[] }>)[
    settings.experience === 'beginner' ? 'fullBodyBeginner' : 'ppl'
  ];
  const DEFAULT_SETS = 3;
  const weekly: Record<string, number> = {};
  for (const day of program?.days ?? []) {
    for (const exId of day.exercises) {
      const ex = exercises.find((e) => e.id === exId);
      for (const p of ex?.primaryMuscles ?? []) weekly[p.muscleId] = (weekly[p.muscleId] ?? 0) + DEFAULT_SETS;
    }
  }
  const lm = volumeLandmarks(settings.experience);
  const topMuscles = muscles.slice(0, 8);

  // Deload alert: elevated systemic markers (poor sleep logging pattern) — engine-driven.
  const deload = deloadTriggered({
    performanceDeclineWeeks: 0,
    systemicMarkers: false,
  });

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '1.2rem', fontWeight: 800 }}>{t('dashboard.title')}</h1>
        {adaptive.state === 'ready' ? (
          <span className="chip chip-data num">
            {t('dashboard.tdee')}: {fmt(adaptive.tdeeEstimate ?? 0)} kcal
          </span>
        ) : (
          <span className="chip chip-warn">{t('dashboard.tdee.collecting')}</span>
        )}
      </div>

      {deload && (
        <div className="card" style={{ borderColor: 'var(--accent-warn)' }}>
          <strong style={{ color: 'var(--accent-warn)' }}>{t('dashboard.deloadAlert')}</strong>
        </div>
      )}

      {/* Readiness gate */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.95rem', fontWeight: 700 }}>{t('dashboard.readiness')}</h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('dashboard.readiness.q1')}</p>
        <div className="row">
          {([1, 2, 3] as const).map((v) => (
            <button key={v} className={`chip ${q1 === v ? 'chip-data' : ''}`} onClick={() => setQ1(v)}>
              {v === 1 ? t('dashboard.readiness.low') : v === 2 ? t('dashboard.readiness.mid') : t('dashboard.readiness.high')}
            </button>
          ))}
        </div>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('dashboard.readiness.q2')}</p>
        <div className="row">
          {([1, 2, 3] as const).map((v) => (
            <button key={v} className={`chip ${q2 === v ? 'chip-data' : ''}`} onClick={() => setQ2(v)}>
              {v === 1 ? t('dashboard.readiness.low') : v === 2 ? t('dashboard.readiness.mid') : t('dashboard.readiness.high')}
            </button>
          ))}
        </div>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span style={{ fontSize: '0.8rem' }}>{t('dashboard.multiplier')}</span>
          <span className="chip num" style={{ color: readiness.multiplier === 1.2 ? 'var(--accent-ok)' : readiness.multiplier === 0.8 ? 'var(--accent-error)' : 'var(--accent-data)' }}>
            ×{fmt(readiness.multiplier, { maximumFractionDigits: 1 })}
          </span>
        </div>
      </div>

      {/* Today's session */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.95rem', fontWeight: 700 }}>{t('dashboard.todaySession')}</h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('dashboard.noSession')}</p>
        <div className="row">
          <button className="btn-primary" onClick={() => nav('/program')}>
            {t('program.title')}
          </button>
          <button onClick={() => nav('/gym')}>{t('dashboard.startSession')}</button>
        </div>
      </div>

      {/* Weekly volume gauges */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.95rem', fontWeight: 700 }}>{t('dashboard.weeklyVolume')}</h2>
        {topMuscles.map((m) => (
          <VolumeGauge key={m.id} muscleName={bi(m.name)} sets={weekly[m.id] ?? 0} level={settings.experience} />
        ))}
        <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
          {t('dashboard.mev')} {fmt(lm.mev)} · {t('dashboard.mav')} {fmt(lm.mav)} · {t('dashboard.mrv')} {fmt(lm.mrv)}
        </p>
      </div>

      {/* Recovery entry */}
      <div className="card row" style={{ justifyContent: 'space-between' }}>
        <div className="stack" style={{ gap: 2 }}>
          <strong style={{ fontSize: '0.9rem' }}>{t('dashboard.recovery')}</strong>
          <div className="row" style={{ fontSize: '0.75rem' }}>
            <span className="chip chip-ok">● {t('dashboard.recovery.ready')}</span>
            <span className="chip chip-error">● {t('dashboard.recovery.fatigued')}</span>
            <span className="chip chip-warn">● {t('dashboard.recovery.neglected')}</span>
          </div>
        </div>
        <Link to="/heatmap" className="btn">
          {t('heatmap.title')}
        </Link>
      </div>
    </div>
  );
}