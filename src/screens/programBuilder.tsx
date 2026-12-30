// Program Builder & Swap Engine (§9.5) — ready splits + custom, equipment filter,
// MEV/MAV/MRV gauges, deload alerts, "الجهاز مشغول!" swap top-3 with reason chips,
// double-progression guidance.

import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/useLang';
import { useSettings } from '../state/settingsStore';
import { useProgram, computeWeeklySets } from '../state/programStore';
import { findSwaps } from '../engines/swapScorer';
import { volumeLandmarks } from '../engines/fatigueEngine';
import { VolumeGauge } from '../components/VolumeGauge';
import musclesJson from '../data/muscles.json';
import exercisesJson from '../data/exercises.json';
import programsJson from '../data/programs.json';
import painJson from '../data/pain_matrix.json';
import type { Exercise, Muscle, PainFlag } from '../types';

const muscles = musclesJson as Muscle[];
const exercises = exercisesJson as Exercise[];
const painMatrix = painJson as PainFlag[];
const splits = programsJson as Record<string, { id: string; name: { ar: string; en: string }; days: { name: { ar: string; en: string }; exercises: string[] }[] }>;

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

  const weekly = useMemo(() => computeWeeklySets(program, exercises), [program]);
  const lm = volumeLandmarks(settings.experience);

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

  return (
    <div className="stack">
      <h1 style={{ fontSize: '1.15rem', fontWeight: 800 }}>{t('program.title')}</h1>

      {/* Ready splits */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('program.readySplits')}</h2>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {Object.entries(splits).map(([key, s]) => (
            <button key={key} className={`chip ${program?.splitId === s.id ? 'chip-data' : ''}`} onClick={() => void applySplit(s.id)}>
              {bi(s.name)}
            </button>
          ))}
        </div>
        {settings.equipmentProfile.length > 0 && (
          <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{t('program.equipmentFilter')}</p>
        )}
      </div>

      {/* Active program */}
      {program && (
        <div className="card stack">
          <h2 style={{ fontSize: '0.95rem', fontWeight: 700 }}>{bi({ ar: program.nameAr, en: program.nameEn })}</h2>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('program.doubleProgression')}</p>
          {program.days.map((day, di) => (
            <div key={di} className="stack" style={{ gap: 4 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <strong style={{ fontSize: '0.82rem' }}>
                  {t('program.day')} {fmt(di + 1)} — {lang === 'ar' ? day.nameAr : day.nameEn}
                </strong>
                <button className="btn-primary" style={{ fontSize: '0.72rem', padding: '0.25rem 0.7rem' }} onClick={() => startDay(di)}>
                  {t('dashboard.startSession')}
                </button>
              </div>
              {day.exercises.map((exId) => {
                const ex = exercises.find((e) => e.id === exId);
                if (!ex) return null;
                return (
                  <div key={exId} className="row" style={{ justifyContent: 'space-between', gap: 6 }}>
                    <span className="cell-wrap grow" style={{ fontSize: '0.8rem' }}>
                      {bi(ex.name)}
                      <span className="num" style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                        {' '}
                        · {fmt(day.sets)}×{fmt(day.repRange[0])}–{fmt(day.repRange[1])}
                      </span>
                    </span>
                    <button
                      className="chip chip-warn"
                      style={{ fontSize: '0.68rem', cursor: 'pointer', whiteSpace: 'nowrap' }}
                      onClick={() => setSwapFor(busyOpen === exId ? null : (setBusyOpen(exId), ex))}
                    >
                      {t('program.busy.alt')}
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* Swap results */}
      {swapFor && (
        <div className="card stack">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>
              {t('program.swaps')} — {bi(swapFor.name)}
            </h2>
            <button style={{ fontSize: '0.7rem' }} onClick={() => { setSwapFor(null); setBusyOpen(null); }}>
              {t('common.close')}
            </button>
          </div>
          {swaps.length === 0 ? (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('program.noSwaps')}</p>
          ) : (
            swaps.map((c) => (
              <div key={c.exercise.id} className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 4 }}>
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

      {/* Weekly volume gauges */}
      {program && (
        <div className="card stack">
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('dashboard.weeklyVolume')}</h2>
          {muscles.slice(0, 10).map((m) => (
            <VolumeGauge key={m.id} muscleName={bi(m.name)} sets={weekly[m.id] ?? 0} level={settings.experience} />
          ))}
          <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            MEV {fmt(lm.mev)} · MAV {fmt(lm.mav)} · MRV {fmt(lm.mrv)}
          </p>
        </div>
      )}

      <div className="card" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
        {t('program.overloadReminder')}
      </div>
    </div>
  );
}