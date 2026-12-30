// Gym Floor Mode (§9.6) — mobile-first OLED-dark full-screen logging.
// Separate L/R weight fields, >5% imbalance chip, RIR/RPE quick pickers, timestamp-based
// rest timer (drift-free when backgrounded), warm-up pyramid, plate calculator.
// Offline-guaranteed: everything is local + autosaved.

import { useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useLang } from '../i18n/useLang';
import { useSession, type SetDraft } from '../state/sessionStore';
import { useSettings } from '../state/settingsStore';
import { warmupPyramid, calculatePlates, imbalanceWarning, suggestedRestSec } from '../engines/gymMath';
import exercisesJson from '../data/exercises.json';
import programsJson from '../data/programs.json';
import type { Exercise } from '../types';

const exercises = exercisesJson as Exercise[];
const programs = programsJson as Record<string, { days: { exercises: string[] }[] }>;

function RestTimer() {
  const { t, fmt } = useLang();
  const restEndsAt = useSession((s) => s.restEndsAt);
  const stopRest = useSession((s) => s.stopRest);
  const [, force] = useState(0);

  // Compute from timestamp — never from intervals (drift-free, §10).
  useEffect(() => {
    if (restEndsAt === null) return;
    const id = setInterval(() => {
      force((n) => n + 1);
      if (Date.now() >= restEndsAt) stopRest();
    }, 250);
    return () => clearInterval(id);
  }, [restEndsAt, stopRest]);

  if (restEndsAt === null) return null;
  const remainMs = Math.max(0, restEndsAt - Date.now());
  const sec = Math.ceil(remainMs / 1000);
  const total = 180;
  return (
    <div className="card row no-print" style={{ position: 'sticky', bottom: 8, zIndex: 40, justifyContent: 'space-between', borderColor: 'var(--accent-data)' }}>
      <span className="num" style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--accent-data)' }}>
        {fmt(Math.floor(sec / 60))}:{fmt(sec % 60).padStart(2, '0')}
      </span>
      <div style={{ flex: 1, marginInline: '0.75rem', height: 6, background: 'var(--border)', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ width: `${(remainMs / (total * 1000)) * 100}%`, height: '100%', background: 'var(--accent-data)' }} />
      </div>
      <button onClick={stopRest} style={{ fontSize: '0.75rem' }}>
        {t('common.close')}
      </button>
    </div>
  );
}

function SetRow({ draft }: { draft: SetDraft }) {
  const { t, fmt } = useLang();
  const updateSet = useSession((s) => s.updateSet);
  const startRest = useSession((s) => s.startRest);
  const ex = exercises.find((e) => e.id === draft.exerciseId);
  const isCompound = ex ? !['isolation', 'carry'].includes(ex.movementPattern) : true;
  const lastCompleted = useSession((s) =>
    s.sets.filter((x) => x.exerciseId === draft.exerciseId && x.completedAt > 0).slice(-1)[0],
  );
  const imbalance = imbalanceWarning(draft.weightKgL, draft.weightKgR);
  const unilateral = draft.weightKgL !== undefined && draft.weightKgR === undefined;
  const { lang } = useLang();
  const displayName = lang === 'ar' ? draft.exerciseName.ar : draft.exerciseName.en;

  const log = () => {
    const completedAt = Date.now();
    updateSet(draft.id, { completedAt });
    const rir = draft.rir ?? 2;
    startRest(suggestedRestSec(isCompound, rir));
  };

  return (
    <div className="card stack" style={{ gap: 6, padding: '0.6rem' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span style={{ fontSize: '0.8rem', fontWeight: 600 }} className="cell-wrap">
          {displayName}
        </span>
        {lastCompleted && (
          <span className="num" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
            {fmt(lastCompleted.weightKgL ?? 0)}×{fmt(lastCompleted.reps)}
          </span>
        )}
      </div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>
        <label className="row" style={{ gap: 4 }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('gym.left')}</span>
          <input
            className="num"
            style={{ width: 64 }}
            inputMode="decimal"
            value={draft.weightKgL ?? ''}
            onChange={(e) => updateSet(draft.id, { weightKgL: e.target.value === '' ? undefined : Number(e.target.value) })}
          />
        </label>
        <label className="row" style={{ gap: 4 }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('gym.right')}</span>
          <input
            className="num"
            style={{ width: 64 }}
            inputMode="decimal"
            value={draft.weightKgR ?? ''}
            onChange={(e) => updateSet(draft.id, { weightKgR: e.target.value === '' ? undefined : Number(e.target.value) })}
          />
        </label>
        <label className="row" style={{ gap: 4 }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('common.reps')}</span>
          <input
            className="num"
            style={{ width: 52 }}
            inputMode="numeric"
            value={draft.reps || ''}
            onChange={(e) => updateSet(draft.id, { reps: Number(e.target.value) || 0 })}
          />
        </label>
      </div>
      <div className="row" style={{ flexWrap: 'wrap', gap: 4 }}>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('gym.rir')}:</span>
        {[0, 1, 2, 3, 4].map((r) => (
          <button key={r} className={`chip num ${draft.rir === r ? 'chip-data' : ''}`} style={{ padding: '0.05rem 0.5rem' }} onClick={() => updateSet(draft.id, { rir: r, rpe: 10 - r })}>
            {fmt(r)}
          </button>
        ))}
        {imbalance && <span className="chip chip-error">⚠ {t('gym.imbalance')}</span>}
        {unilateral && <span className="chip" style={{ fontSize: '0.66rem' }}>{t('gym.unilateral')}</span>}
      </div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="btn-primary" style={{ fontSize: '0.78rem', padding: '0.35rem 1rem' }} onClick={log}>
          ✓ {t('gym.logSet')}
        </button>
        <button
          style={{ fontSize: '0.7rem' }}
          onClick={() => startRest(suggestedRestSec(isCompound, draft.rir))}
          title={isCompound ? t('gym.restSuggest.compound') : t('gym.restSuggest.isolation')}
        >
          ⏱ {t('gym.restStart')}
        </button>
      </div>
    </div>
  );
}


function WarmupPanel({ workingKg }: { workingKg: number }) {
  const { t, fmt } = useLang();
  const pyramid = useMemo(() => warmupPyramid(workingKg), [workingKg]);
  return (
    <div className="card stack" style={{ gap: 4 }}>
      <strong style={{ fontSize: '0.85rem' }}>{t('gym.warmup')}</strong>
      <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{t('gym.warmup.general')}</span>
      {pyramid.map((s, i) => (
        <div key={i} className="row num" style={{ justifyContent: 'space-between', fontSize: '0.8rem' }}>
          <span>
            {fmt(s.pctOfWorking * 100)}٪ → {fmt(s.weight)} kg
          </span>
          <span style={{ color: 'var(--text-muted)' }}>
            {s.reps} {t('common.reps')}
          </span>
        </div>
      ))}
      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t('gym.microRest')}</span>
    </div>
  );
}

function PlateCalculator() {
  const { t, fmt } = useLang();
  const settings = useSettings();
  const [target, setTarget] = useState('100');
  const unit = settings.units === 'imperial' ? 'imperial' : 'metric';
  const result = useMemo(() => calculatePlates(Number(target) || 0, unit), [target, unit]);
  return (
    <div className="card stack" style={{ gap: 6 }}>
      <strong style={{ fontSize: '0.85rem' }}>{t('gym.plates')}</strong>
      <label className="row" style={{ gap: 6 }}>
        <span style={{ fontSize: '0.75rem' }}>{t('gym.plates.target')}</span>
        <input className="num" style={{ width: 80 }} inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} />
        <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{unit === 'metric' ? 'kg' : 'lb'}</span>
      </label>
      {!result.ok && result.reason === 'under_bar' && (
        <span className="chip chip-error">{t('gym.plates.under')}</span>
      )}
      {result.ok && (
        <div className="stack" style={{ gap: 2 }}>
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            {t('gym.plates.bar')}: {fmt(result.barWeight)} · {t('gym.perSide')}:
          </span>
          <div className="row num" style={{ flexWrap: 'wrap' }}>
            {result.perSide.length === 0 && <span>—</span>}
            {result.perSide.map((p, i) => (
              <span key={i} className="chip chip-data">
                {fmt(p)}
              </span>
            ))}
          </div>
        </div>
      )}
      {!result.ok && result.reason === 'not_representable' && result.nearestAlternative && (
        <div className="stack" style={{ gap: 2 }}>
          <span className="chip chip-warn">
            {t('gym.plates.nearest')}: {fmt(result.nearestAlternative.totalWeight)} ({result.nearestAlternative.delta > 0 ? '+' : ''}
            {fmt(result.nearestAlternative.delta)})
          </span>
          <div className="row num" style={{ flexWrap: 'wrap' }}>
            {result.nearestAlternative.perSide.map((p, i) => (
              <span key={i} className="chip">
                {fmt(p)}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function GymFloor() {
  const { t, fmt, lang } = useLang();
  const location = useLocation();
  const settings = useSettings();
  const { active, sets, startSession, addSet, completeSession, loadHistory } = useSession();
  const [workingWeight, setWorkingWeight] = useState('80');

  const dayIndex = (location.state as { dayIndex?: number } | null)?.dayIndex ?? 0;

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  // Auto-start today's session from the active program when arriving from Program Builder.
  useEffect(() => {
    if (active) return;
    const prog = (programs as Record<string, { days: { exercises: string[] }[] }>)[settings.experience === 'beginner' ? 'fullBodyBeginner' : 'ppl'];
    const day = prog?.days[dayIndex % (prog?.days.length ?? 1)];
    if (!day) return;
    startSession(
      new Date().toISOString().slice(0, 10),
      day.exercises
        .filter((id) => exercises.some((e) => e.id === id))
        .map((id) => {
          const ex = exercises.find((e) => e.id === id)!;
          return { id, name: ex.name };
        }),
    );
  }, [active, dayIndex, settings.experience, startSession]);

  const grouped = useMemo(() => {
    const map = new Map<string, SetDraft[]>();
    for (const s of sets) {
      const arr = map.get(s.exerciseId) ?? [];
      arr.push(s);
      map.set(s.exerciseId, arr);
    }
    return [...map.entries()];
  }, [sets]);

  return (
    <div className="stack" style={{ maxWidth: 640, marginInline: 'auto' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '1.1rem', fontWeight: 800 }}>{t('gym.title')}</h1>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('gym.offlineNote')}</span>
      </div>

      <RestTimer />

      {grouped.map(([exId, list]) => {
        const ex = exercises.find((e) => e.id === exId);
        return (
          <div key={exId} className="stack" style={{ gap: 6 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{ex ? (lang === 'ar' ? ex.name.ar : ex.name.en) : exId}</h2>
              <button style={{ fontSize: '0.7rem' }} onClick={() => addSet(exId, ex?.name ?? { ar: exId, en: exId })}>
                + {t('gym.addSet')}
              </button>
            </div>
            {list.map((draft) => (
              <SetRow key={draft.id} draft={draft} />
            ))}
          </div>
        );
      })}

      <div className="row" style={{ flexWrap: 'wrap', gap: 8, alignItems: 'flex-start' }}>
        <div style={{ flex: '1 1 240px' }}>
          <WarmupPanel workingKg={Number(workingWeight) || 0} />
          <label className="row" style={{ gap: 6, marginTop: 6 }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{t('gym.weight')}</span>
            <input className="num" style={{ width: 70 }} inputMode="decimal" value={workingWeight} onChange={(e) => setWorkingWeight(e.target.value)} />
          </label>
        </div>
        <div style={{ flex: '1 1 240px' }}>
          <PlateCalculator />
        </div>
      </div>

      <button
        className="btn-primary"
        style={{ padding: '0.75rem', fontSize: '0.9rem' }}
        onClick={() => void completeSession()}
      >
        {t('gym.completeSession')}
      </button>
      <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center' }}>
        {fmt(sets.filter((s) => s.completedAt > 0).length)} {t('common.sets')} ✓
      </p>
    </div>
  );
}