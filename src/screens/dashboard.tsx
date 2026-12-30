// Today Dashboard — readiness gate (0.8/1.0/1.2), today's session card, weekly volume
// gauges, recovery heatmap entry, adaptive TDEE status chip (§9.2).

import { useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Play, Activity, Zap, Flame, Heart } from 'lucide-react';
import { useLang } from '../i18n/useLang';
import { useSettings } from '../state/settingsStore';
import { useNutrition } from '../state/nutritionStore';
import { readinessMultiplier, deloadTriggered, volumeLandmarks } from '../engines/fatigueEngine';
import { adaptiveTdee } from '../engines/nutritionEngine';
import { VolumeBar } from '../components/VolumeBar';
import { ReadinessRing } from '../components/ReadinessRing';
import { KpiCard } from '../components/KpiCard';
import { glow } from '../components/glow';
import musclesJson from '../data/muscles.json';
import programsJson from '../data/programs.json';
import exercisesJson from '../data/exercises.json';
import type { Muscle, Exercise } from '../types';

const muscles = musclesJson as Muscle[];
const exercises = exercisesJson as Exercise[];

export function Dashboard() {
  const { t, bi, fmt, lang } = useLang();
  const nav = useNavigate();
  const settings = useSettings();
  const nutrition = useNutrition();
  useEffect(() => {
    if (!settings.onboarded) nav('/onboarding');
  }, [settings.onboarded, nav]);

  const readiness = useMemo(() => readinessMultiplier({ sleepQuality: 2, nutritionAdherence: 2 }), []);
  const readinessScore = Math.round(((readiness.multiplier - 0.8) / 0.4) * 100);

  const adaptive = useMemo(
    () => adaptiveTdee(nutrition.weightLog, nutrition.tdeeEstimate),
    [nutrition.weightLog, nutrition.tdeeEstimate],
  );

  // Weekly sets per muscle from the active program (or first ready split as preview).
  const program = (programsJson as Record<string, { id: string; name: { ar: string; en: string }; days: { exercises: string[] }[] }>)[
    settings.experience === 'beginner' ? 'full_body_beginner' : 'ppl'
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
  const totalSets = Object.values(weekly).reduce((a, b) => a + b, 0);
  const topMuscles = muscles.slice(0, 6);

  // Deload alert: elevated systemic markers (poor sleep logging pattern) — engine-driven.
  const deload = deloadTriggered({
    performanceDeclineWeeks: 0,
    systemicMarkers: false,
  });

  return (
    <div className="bento">
      {/* Hero strip */}
      <div className="hero card-glow stack" style={{ ...glow('var(--accent-data)'), gap: '0.75rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div className="stack" style={{ gap: 2 }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{t('dashboard.title')}</span>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, letterSpacing: '-0.02em' }}>{new Date().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US', { weekday: 'long', month: 'short', day: 'numeric' })}</h1>
          </div>
          <ReadinessRing multiplier={readiness.multiplier} size={92} />
        </div>
        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>
          {readiness.multiplier === 1.2 ? t('dashboard.readiness.high') : readiness.multiplier === 0.8 ? t('dashboard.readiness.low') : t('dashboard.readiness.mid')} · {t('dashboard.multiplier')} ×{fmt(readiness.multiplier, { maximumFractionDigits: 1 })}
        </p>
      </div>

      {deload && (
        <div className="card-glow stack" style={{ gridColumn: '1 / -1', ...glow('var(--accent-warn)') }}>
          <div className="row" style={{ alignItems: 'center', gap: 8 }}>
            <Flame size={16} style={{ color: 'var(--accent-warn)' }} />
            <strong style={{ color: 'var(--accent-warn)' }}>{t('dashboard.deloadAlert')}</strong>
          </div>
        </div>
      )}

      {/* KPI row: Weekly Sets · Recovery Ready % · Adaptive TDEE */}
      <KpiCard icon={Activity} label={t('dashboard.weeklyVolume')} value={totalSets} sub={t('common.week')} accent="var(--accent-ok)" />
      <KpiCard icon={Heart} label="Recovery Ready" value={`${readinessScore}%`} sub={t('dashboard.recovery')} accent="var(--accent-data)" />
      <KpiCard icon={Zap} label={t('dashboard.tdee')} value={adaptive.state === 'ready' ? fmt(adaptive.tdeeEstimate ?? 0) : '—'} sub="kcal" accent="var(--accent-data)" />

      {/* Today's session CTA card */}
      <div className="card-glow stack" style={{ gridColumn: '1 / -1', ...glow('var(--accent-ok)') }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div className="stack" style={{ gap: 2 }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{t('dashboard.todaySession')}</span>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 800, margin: 0 }}>{program ? bi(program.name) : t('program.title')}</h2>
          </div>
          <button className="btn-primary" onClick={() => nav('/program')} style={{ height: 40 }}>
            <Play size={16} style={{ marginInlineEnd: 6 }} /> {t('dashboard.startSession')}
          </button>
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>{t('dashboard.noSession')}</p>
      </div>

      {/* Weekly volume — segmented bands, fixed RTL counter */}
      <div className="card-glow stack" style={{ gridColumn: '1 / -1', ...glow('var(--accent-data)'), gap: '0.75rem' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: '0.85rem', fontWeight: 800 }}>{t('dashboard.weeklyVolume')}</span>
          <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t('dashboard.mev')} {fmt(lm.mev)} · {t('dashboard.mav')} {fmt(lm.mav)} · {t('dashboard.mrv')} {fmt(lm.mrv)}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
          {topMuscles.map((m) => (
            <VolumeBar key={m.id} muscleName={bi(m.name)} sets={weekly[m.id] ?? 0} level={settings.experience} />
          ))}
        </div>
      </div>

      {/* Recovery entry */}
      <div className="card-glow stack" style={{ gridColumn: '1 / -1', ...glow('var(--accent-ok)') }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div className="stack" style={{ gap: 2 }}>
            <strong style={{ fontSize: '0.85rem' }}>{t('dashboard.recovery')}</strong>
            <div className="row" style={{ fontSize: '0.7rem' }}>
              <span className="chip chip-ok">● {t('dashboard.recovery.ready')}</span>
              <span className="chip chip-error">● {t('dashboard.recovery.fatigued')}</span>
              <span className="chip chip-warn">● {t('dashboard.recovery.neglected')}</span>
            </div>
          </div>
          <Link to="/heatmap" className="btn" style={{ height: 36, fontSize: '0.8rem' }}>
            <Heart size={14} style={{ marginInlineEnd: 6 }} /> {t('heatmap.title')}
          </Link>
        </div>
      </div>
    </div>
  );
}
