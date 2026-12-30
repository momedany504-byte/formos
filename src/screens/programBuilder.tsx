// Program Builder & Swap Engine (§9.5) — ready splits + custom, equipment filter,
// MEV/MAV/MRV gauges, deload alerts, "الجهاز مشغول!" swap top-3 with reason chips,
// double-progression guidance. Precision Lab layout: day cards + live side summary.

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Target, Dumbbell, BarChart3, ShieldAlert } from 'lucide-react';
import { useLang } from '../i18n/useLang';
import { glow } from '../components/glow';
import { useSettings } from '../state/settingsStore';
import { useProgram, computeWeeklySets } from '../state/programStore';
import { findSwaps } from '../engines/swapScorer';
import { volumeLandmarks } from '../engines/fatigueEngine';
import musclesJson from '../data/muscles.json';
import exercisesJson from '../data/exercises.json';
import programsJson from '../data/programs.json';
import painJson from '../data/pain_matrix.json';
import type { Exercise, Muscle, PainFlag } from '../types';

const muscles = musclesJson as Muscle[];
const exercises = exercisesJson as Exercise[];
const painMatrix = painJson as PainFlag[];
const splits = programsJson as Record<string, { id: string; name: { ar: string; en: string }; days: { name: { ar: string; en: string }; exercises: string[] }[] }>;

const SPLIT_ORDER = ['ppl', 'upper_lower', 'chest_arms', 'back_shoulders', 'full_body_beginner'] as const;

const REASON_LABEL: Record<string, 'program.reason.fiberAngle' | 'program.reason.resistanceCurve' | 'program.reason.jointSafe' | 'program.reason.muscleOverlap'> = {
  fiberAngle: 'program.reason.fiberAngle',
  resistanceCurve: 'program.reason.resistanceCurve',
  jointSafe: 'program.reason.jointSafe',
  muscleOverlap: 'program.reason.muscleOverlap',
};

export function ProgramBuilder() {
  const { t, bi, fmt, lang } = useLang();
  const nav = useNavigate();
  const settings = useSettings();
  const { program, setProgram } = useProgram();
  const [swapFor, setSwapFor] = useState<Exercise | null>(null);
  const [busyOpen, setBusyOpen] = useState<string | null>(null);

  const availableExercises = useMemo(
    () => exercises.filter((e) => e.equipment.every((tag) => settings.equipmentProfile.includes(tag) || tag === 'bodyweight')),
    [settings.equipmentProfile],
  );

  // Pre-select the first split (PPL or Upper/Lower) on load when no program is active.
  useEffect(() => {
    if (!program) {
      const first = Object.keys(splits).find((id) => SPLIT_ORDER.includes(id as typeof SPLIT_ORDER[number])) ?? Object.keys(splits)[0];
      if (first) void applySplit(first);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const weekly = useMemo(() => computeWeeklySets(program, exercises), [program]);
  const lm = volumeLandmarks(settings.experience);
  const totalSets = Object.values(weekly).reduce((a, b) => a + b, 0);

  const applySplit = async (splitId: string) => {
    const split = splits[splitId];
    if (!split) return;
    await setProgram({
      id: `prog_${splitId}`,
      nameAr: split.name.ar,
      nameEn: split.name.en,
      splitId,
      days: split.days.map((d) => ({
        nameAr: d.name.ar,
        nameEn: d.name.en,
        exercises: d.exercises.filter((id) => availableExercises.some((e) => e.id === id)),
        sets: 3,
        repRange: [8, 12],
      })),
    });
  };

  const swaps = useMemo(() => {
    if (!swapFor) return [];
    return findSwaps({
      busyExercise: swapFor,
      allExercises: availableExercises,
      userEquipment: settings.equipmentProfile,
      painFlags: settings.injuries,
      painMatrix,
    });
  }, [swapFor, availableExercises, settings.equipmentProfile, settings.injuries]);

  const startDay = (dayIndex: number) => {
    if (!program) return;
    nav('/gym', { state: { dayIndex } });
  };

  const primaryMuscleBadges = (ex: Exercise) =>
    ex.primaryMuscles.slice(0, 2).map((p) => {
      const m = muscles.find((x) => x.id === p.muscleId);
      return m ? bi(m.name) : '';
    }).filter(Boolean);

  return (
    <div className="bento">
      {/* Header */}
      <div className="hero card-glow stack" style={{ gridColumn: '1 / -1', ...glow('var(--accent-data)') }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <div className="stack" style={{ gap: 2 }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{t('program.title')}</span>
            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, margin: 0 }}>{program ? bi({ ar: program.nameAr, en: program.nameEn }) : t('program.readySplits')}</h1>
          </div>
        </div>
        <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: 0 }}>{t('program.doubleProgression')}</p>
      </div>

      {/* Ready splits pills */}
      <div className="card-glow stack" style={{ gridColumn: 'span 4', ...glow('var(--accent-data)') }}>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{t('program.readySplits')}</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 6 }}>
          {SPLIT_ORDER.map((key) => {
            const s = splits[key];
            if (!s) return null;
            const active = program?.splitId === s.id;
            return (
              <button
                key={key}
                className="chip"
                style={{
                  fontSize: '0.75rem',
                  padding: '0.5rem 0.75rem',
                  justifyContent: 'center',
                  color: active ? 'var(--accent-data)' : 'var(--text-muted)',
                  background: active ? 'color-mix(in srgb, var(--accent-data) 20%, var(--surface))' : 'transparent',
                  borderColor: active ? 'var(--accent-data)' : 'var(--border)',
                  fontWeight: active ? 700 : 400,
                }}
                onClick={() => void applySplit(key)}
              >
                <Dumbbell size={14} style={{ marginInlineEnd: 6, color: active ? 'var(--accent-data)' : 'var(--text-muted)' }} />
                {bi(s.name)}
              </button>
            );
          })}
        </div>
        {settings.equipmentProfile.length > 0 && (
          <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 6 }}>{t('program.equipmentFilter')}</p>
        )}
      </div>

      {/* Live side summary: weekly sets vs MEV/MAV/MRV */}
      <div className="card-glow stack" style={{ gridColumn: 'span 4', ...glow('var(--accent-ok)') }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{t('dashboard.weeklyVolume')}</span>
          <span className="num" style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--accent-ok)' }}>{totalSets}</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
          {muscles.slice(0, 8).map((m) => (
            <div key={m.id} className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <span className="cell-wrap" style={{ fontSize: '0.75rem' }}>{bi(m.name)}</span>
              <div className="segmented-band" style={{ height: 6, width: 90 }}>
                <div className="segment segment-mev" style={{ width: `${(lm.mev / (lm.mrv * 1.15)) * 100}%` }} />
                <div className="segment segment-mav" style={{ insetInlineStart: `${(lm.mev / (lm.mrv * 1.15)) * 100}%`, width: `${(lm.mav / (lm.mrv * 1.15) - lm.mev / (lm.mrv * 1.15)) * 100}%` }} />
                <div className="segment segment-mrv" style={{ insetInlineStart: `${(lm.mav / (lm.mrv * 1.15)) * 100}%`, width: `${(lm.mrv / (lm.mrv * 1.15) - lm.mav / (lm.mrv * 1.15)) * 100}%` }} />
                <div
                  className="segment"
                  style={{
                    insetInlineStart: `${Math.min(100, ((weekly[m.id] ?? 0) / (lm.mrv * 1.15)) * 100)}%`,
                    width: '2px',
                    background: 'var(--color-text)',
                    opacity: 0.9,
                    boxShadow: '0 0 8px currentColor',
                  }}
                />
              </div>
              <span className="num-ratio" style={{ fontSize: '0.7rem', fontWeight: 700, minWidth: 26, textAlign: 'right' }} dir="ltr">
                {fmt(weekly[m.id] ?? 0)}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Active program — rich day cards */}
      {program && (
        <div className="card-glow stack" style={{ gridColumn: 'span 8', ...glow('var(--accent-data)'), gap: '0.75rem' }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontWeight: 600, letterSpacing: '0.05em', textTransform: 'uppercase' }}>{t('program.title')}</span>
            <button className="btn-primary" onClick={() => startDay(0)} style={{ height: 36, fontSize: '0.8rem' }}>
              <Play size={14} style={{ marginInlineEnd: 6 }} /> {t('dashboard.startSession')}
            </button>
          </div>
          {program.days.map((day, di) => (
            <div key={di} className="stack" style={{ gap: 8 }}>
              <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div className="row" style={{ alignItems: 'center', gap: 8 }}>
                  <div style={{ width: 28, height: 28, borderRadius: 8, background: 'color-mix(in srgb, var(--accent-data) 15%, var(--surface))', border: '1px solid color-mix(in srgb, var(--accent-data) 35%, var(--border))', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                    <BarChart3 size={14} style={{ color: 'var(--accent-data)' }} />
                  </div>
                  <strong style={{ fontSize: '0.85rem', fontWeight: 700 }}>{t('program.day')} {fmt(di + 1)} — {lang === 'ar' ? day.nameAr : day.nameEn}</strong>
                </div>
                <button className="btn-primary" style={{ fontSize: '0.75rem', padding: '0.25rem 0.7rem' }} onClick={() => startDay(di)}>
                  {t('dashboard.startSession')}
                </button>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
                {day.exercises.map((exId) => {
                  const ex = exercises.find((e) => e.id === exId);
                  if (!ex) return null;
                  const muscles = primaryMuscleBadges(ex);
                  return (
                    <div key={exId} className="card-glow stack" style={{ ...glow('var(--accent-data)'), gap: 6, padding: '0.75rem' }}>
                      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'start', gap: 6 }}>
                        <div className="cell-wrap grow" style={{ fontSize: '0.85rem', fontWeight: 700 }}>{bi(ex.name)}</div>
                        <button
                          className="chip chip-warn"
                          style={{ fontSize: '0.68rem', cursor: 'pointer', padding: '0.15rem 0.5rem', whiteSpace: 'nowrap', minWidth: 0 }}
                          onClick={() => setSwapFor(busyOpen === exId ? null : (setBusyOpen(exId), ex))}
                        >
                          {t('program.busy.alt')}
                        </button>
                      </div>
                      <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                        <span className="row" style={{ gap: 6 }}>
                          {day.sets}×{day.repRange[0]}–{day.repRange[1]} {t('common.reps')}
                        </span>
                        <span>{ex.movementPattern.replace(/_/g, ' ')}</span>
                      </div>
                      <div className="row" style={{ flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                        {muscles.map((muscle, i) => (
                          <span key={i} className="chip" style={{ fontSize: '0.65rem', borderColor: 'color-mix(in srgb, var(--accent-data) 35%, var(--border))', color: 'var(--accent-data)', background: 'color-mix(in srgb, var(--accent-data) 10%, var(--surface))' }}>
                            <Target size={10} style={{ marginInlineEnd: 4 }} /> {muscle}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Swap results */}
      {swapFor && (
        <div className="card-glow stack" style={{ gridColumn: '1 / -1', ...glow('var(--accent-warn)') }}>
          <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div className="row" style={{ alignItems: 'center', gap: 8 }}>
              <ShieldAlert size={16} style={{ color: 'var(--accent-warn)' }} />
              <h2 style={{ fontSize: '0.9rem', fontWeight: 700, margin: 0 }}>{t('program.swaps')} — {bi(swapFor.name)}</h2>
            </div>
            <button style={{ fontSize: '0.7rem' }} onClick={() => { setSwapFor(null); setBusyOpen(null); }}>
              {t('common.close')}
            </button>
          </div>
          {swaps.length === 0 ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('program.noSwaps')}</p>
          ) : (
            swaps.map((c) => (
              <div key={c.exercise.id} className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                <span style={{ fontSize: '0.82rem' }}>{bi(c.exercise.name)}</span>
                <span className="row" style={{ flexWrap: 'wrap' }}>
                  <span className="chip chip-data num">{fmt(c.matchScore)}</span>
                  {c.reasons.map((r) => (
                    <span key={r.key} className="chip chip-ok" style={{ fontSize: '0.66rem' }}>
                      {t(REASON_LABEL[r.key])}
                    </span>
                  ))}
                </span>
              </div>
            ))
          )}
        </div>
      )}

      <div className="card-glow" style={{ gridColumn: '1 / -1', fontSize: '0.75rem', color: 'var(--text-muted)', ...glow('var(--accent-data)'), padding: '0.75rem 1rem' }}>
        {t('program.overloadReminder')}
      </div>
    </div>
  );
}
