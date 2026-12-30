// 3D Recovery Heatmap (§9.4) — 14-day window on the same model. Tapping a muscle
// opens its stimulus history. Legend bilingual; colors match tokens exactly.

import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { useLang } from '../i18n/useLang';
import { computeRecoveryState, recoveryColor, useHeatmapColorModes, type HeatmapInput } from '../three/HeatmapLayer';
import { recoveryHoursFor } from '../engines/fatigueEngine';
import { useSettings } from '../state/settingsStore';
import { useSession } from '../state/sessionStore';
import { glow } from '../components/glow';
import musclesJson from '../data/muscles.json';
import exercisesJson from '../data/exercises.json';
import type { Exercise, Muscle } from '../types';

const AnatomyScene = lazy(() => import('../three/AnatomyScene').then((m) => ({ default: m.AnatomyScene })));

const muscles = musclesJson as Muscle[];
const exercises = exercisesJson as Exercise[];

const DAY_MS = 24 * 3600 * 1000;

export function Heatmap() {
  const { t, bi, fmt } = useLang();
  const settings = useSettings();
  const history = useSession((s) => s.history);
  const loadHistory = useSession((s) => s.loadHistory);
  const [selected, setSelected] = useState<Muscle | null>(null);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const input: HeatmapInput = useMemo(() => {
    const now = Date.now();
    const hoursSince: Record<string, number> = {};
    const recoveryHours: Record<string, number> = {};
    for (const m of muscles) {
      const names = new Set([m.meshId, `${m.meshId}_L`]);
      let lastTs = 0;
      let lastEx: Exercise | undefined;
      for (const ses of history) {
        const ageDays = (now - new Date(ses.dateISO).getTime()) / DAY_MS;
        if (ageDays > 14) continue;
        for (const set of ses.exercises) {
          const ex = exercises.find((e) => e.id === set.exerciseId);
          if (!ex) continue;
          const direct = ex.primaryMuscles.some((p) => names.has(p.muscleId) || p.muscleId === m.id);
          if (direct && new Date(ses.dateISO).getTime() > lastTs) {
            lastTs = new Date(ses.dateISO).getTime();
            lastEx = ex;
          }
        }
      }
      if (lastTs > 0) {
        hoursSince[m.id] = (now - lastTs) / 3600_000;
        recoveryHours[m.id] = recoveryHoursFor(lastEx, settings.experience, false);
      }
    }
    return { muscles, hoursSinceStimulus: hoursSince, recoveryHours };
  }, [history, settings.experience]);

  const colorForMesh = useHeatmapColorModes(input);

  const historyForSelected = useMemo(() => {
    if (!selected) return [];
    const names = new Set([selected.meshId, `${selected.meshId}_L`]);
    return history
      .filter((ses) => {
        const ageDays = (Date.now() - new Date(ses.dateISO).getTime()) / DAY_MS;
        if (ageDays > 14) return false;
        return ses.exercises.some((set) => {
          const ex = exercises.find((e) => e.id === set.exerciseId);
          return ex?.primaryMuscles.some((p) => names.has(p.muscleId) || p.muscleId === selected.id);
        });
      })
      .slice(0, 10);
  }, [selected, history]);

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <div>
          <h1 style={{ fontSize: '1.15rem', fontWeight: 800 }}>{t('heatmap.title')}</h1>
          <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{t('heatmap.subtitle')}</p>
        </div>
        <div className="row" style={{ fontSize: '0.72rem' }}>
          <span className="chip" style={{ color: recoveryColor('ready') }}>● {t('dashboard.recovery.ready')}</span>
          <span className="chip" style={{ color: recoveryColor('fatigued') }}>● {t('dashboard.recovery.fatigued')}</span>
          <span className="chip" style={{ color: recoveryColor('neglected') }}>● {t('dashboard.recovery.neglected')}</span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: '0.75rem' }} className="lab-grid">
        <div className="card-glow" style={{ padding: 0, overflow: 'hidden', minHeight: 420, ...glow('var(--accent-data)') }}>
          <Suspense fallback={<div className="row" style={{ height: 420, justifyContent: 'center' }}>{t('common.loading')}</div>}>
            <AnatomyScene
              selectedMeshId={selected?.meshId ?? null}
              onSelectMuscle={(meshId) => {
                const base = meshId.replace(/_L$/, '');
                const m = muscles.find((x) => x.meshId === base || x.meshId === meshId);
                if (m) setSelected(m);
              }}
              colorForMesh={colorForMesh}
            />
          </Suspense>
        </div>

        <div className="card-glow stack" style={{ ...glow('var(--accent-data)') }}>
          <h2 style={{ fontSize: '0.95rem', fontWeight: 700 }}>
            {selected ? bi(selected.name) : t('anatomy.selectMuscle')}
          </h2>
          {selected && (
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
              {t('dashboard.recovery')}: {t(`dashboard.recovery.${computeRecoveryState(input, selected)}` as 'dashboard.recovery.ready')}
            </p>
          )}
          <h3 style={{ fontSize: '0.85rem', fontWeight: 700, marginTop: 8 }}>{t('heatmap.history')}</h3>
          {historyForSelected.length === 0 ? (
            <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{t('heatmap.noHistory')}</p>
          ) : (
            historyForSelected.map((ses) => (
              <div key={ses.id} className="row" style={{ justifyContent: 'space-between', fontSize: '0.78rem' }}>
                <span className="num">{new Date(ses.dateISO).toLocaleDateString()}</span>
                <span className="num">
                  {ses.exercises
                    .filter((set) => {
                      const ex = exercises.find((e) => e.id === set.exerciseId);
                      return ex?.primaryMuscles.some((p) => p.muscleId === selected?.id);
                    })
                    .map((set) => `${bi(exercises.find((e) => e.id === set.exerciseId)!.name)} ${fmt(set.reps)}×${fmt(set.weightKgL ?? 0)}`)
                    .join(' · ')}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <style>{`
        @media (max-width: 800px) {
          .lab-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}