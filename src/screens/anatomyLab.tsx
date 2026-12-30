// 3D Anatomy Lab (§9.3) — lazy-loaded canvas, layer toggle, muscle side panel with
// Target/Synergist/Stabilizer classification, diagnostic trees with animated 3D arrows,
// Pain Shield overlay.

import { lazy, Suspense, useMemo, useState } from 'react';
import { useLang } from '../i18n/useLang';
import { applyPainShield } from '../engines/fatigueEngine';
import { classifyExercises, getSubdivisions } from '../engines/biomechEngine';
import { useSettings } from '../state/settingsStore';
import musclesJson from '../data/muscles.json';
import subdivisionsJson from '../data/subdivisions.json';
import exercisesJson from '../data/exercises.json';
import treesJson from '../data/diagnostic_trees.json';
import painJson from '../data/pain_matrix.json';
import type { DiagnosticTree, Exercise, ForceArrow as ForceArrowData, Muscle, MuscleSubdivision, PainFlag } from '../types';

const AnatomyScene = lazy(() => import('../three/AnatomyScene').then((m) => ({ default: m.AnatomyScene })));

const muscles = musclesJson as Muscle[];
const subdivisions = subdivisionsJson as MuscleSubdivision[];
const exercises = exercisesJson as Exercise[];
const trees = treesJson as unknown as DiagnosticTree[];
const painMatrix = painJson as PainFlag[];

/** Map a muscle id → its fallback mesh node names (base + _L variant). */
function meshNamesForMuscle(m: Muscle): string[] {
  return [m.meshId, `${m.meshId}_L`];
}

export function AnatomyLab() {
  const { t, bi, lang } = useLang();
  const settings = useSettings();
  const [layer, setLayer] = useState<'superficial' | 'deep'>('superficial');
  const [selected, setSelected] = useState<Muscle | null>(null);
  const [painShield, setPainShield] = useState(false);
  const [activeTree, setActiveTree] = useState<DiagnosticTree | null>(null);
  const [treeNode, setTreeNode] = useState<string | null>(null);

  const painResult = useMemo(
    () =>
      applyPainShield(exercises, settings.injuries, painMatrix, (b) => b[lang]),
    [settings.injuries, lang],
  );

  const painMuscleIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ex of painResult.contraindicated) {
      for (const p of ex.primaryMuscles) ids.add(p.muscleId);
    }
    return ids;
  }, [painResult]);

  // Pain Shield overlay: flagged muscles glow amber (#F59E0B) on the 3D model.
  const colorForMesh = useMemo(() => {
    if (!painShield || painMuscleIds.size === 0) return undefined;
    return (meshId: string) => {
      const base = meshId.replace(/_L$/, '');
      return painMuscleIds.has(base) ? ({ kind: 'pain' as const, color: '#F59E0B' }) : undefined;
    };
  }, [painShield, painMuscleIds]);

  const classification = useMemo(
    () => (selected ? classifyExercises(exercises, selected.id) : null),
    [selected],
  );
  const subs = useMemo(() => (selected ? getSubdivisions(subdivisions, selected.id) : []), [selected]);

  const currentTreeNode = activeTree && treeNode ? activeTree.nodes[treeNode] : null;
  const arrows = useMemo(() => {
    if (!currentTreeNode?.fix) return [] as ForceArrowData[];
    const out: ForceArrowData[] = [];
    if (currentTreeNode.fix.wrongArrow) out.push(currentTreeNode.fix.wrongArrow);
    if (currentTreeNode.fix.rightArrow) out.push(currentTreeNode.fix.rightArrow);
    return out;
  }, [currentTreeNode]);

  const handleSelect = (meshId: string) => {
    const base = meshId.replace(/_L$/, '');
    const m = muscles.find((x) => meshNamesForMuscle(x).includes(base) || meshNamesForMuscle(x).includes(meshId));
    if (m) {
      setSelected(m);
      setActiveTree(null);
      setTreeNode(null);
    }
  };

  const treeExercises = useMemo(
    () => trees.map((tr) => exercises.find((e) => e.id === tr.exerciseId)!).filter(Boolean),
    [],
  );

  return (
    <div className="stack">
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
        <h1 style={{ fontSize: '1.15rem', fontWeight: 800 }}>{t('anatomy.title')}</h1>
        <div className="row">
          <button className={`chip ${layer === 'superficial' ? 'chip-data' : ''}`} onClick={() => setLayer('superficial')}>
            {t('anatomy.layer.superficial')}
          </button>
          <button className={`chip ${layer === 'deep' ? 'chip-data' : ''}`} onClick={() => setLayer('deep')}>
            {t('anatomy.layer.deep')}
          </button>
          <button
            className={`chip ${painShield ? 'chip-warn' : ''}`}
            onClick={() => setPainShield((v) => !v)}
            title={t('anatomy.painShield')}
          >
            🛡 {t('anatomy.painShield')}
          </button>
        </div>
      </div>

      {painShield && settings.injuries.length > 0 && (
        <p style={{ fontSize: '0.75rem', color: 'var(--accent-warn)' }}>{t('anatomy.painShield.on')}</p>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.2fr) minmax(0, 1fr)', gap: '0.75rem' }} className="lab-grid">
        <div className="card" style={{ padding: 0, overflow: 'hidden', position: 'relative', minHeight: 420 }}>
          <Suspense
            fallback={
              <div className="row" style={{ height: 420, justifyContent: 'center', color: 'var(--text-muted)' }}>
                {t('common.loading')}
              </div>
            }
          >
            <AnatomyScene
              layer={layer}
              selectedMeshId={selected ? selected.meshId : null}
              onSelectMuscle={handleSelect}
              colorForMesh={colorForMesh}
              arrows={arrows}
              autoRotate={!selected}
              className=""
            />
          </Suspense>
          {!selected && !activeTree && (
            <p style={{ position: 'absolute', bottom: 8, insetInlineEnd: 12, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {t('anatomy.selectMuscle')}
            </p>
          )}
        </div>

        <div className="stack">
          {/* Diagnostic tree launcher */}
          <div className="card stack">
            <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('anatomy.whyNotWorking')}</h2>
            <div className="row" style={{ flexWrap: 'wrap' }}>
              {treeExercises.map((ex) => (
                <button
                  key={ex.id}
                  className={`chip ${activeTree?.exerciseId === ex.id ? 'chip-data' : ''}`}
                  onClick={() => {
                    const tr = trees.find((x) => x.exerciseId === ex.id)!;
                    setActiveTree(tr);
                    setTreeNode(tr.root);
                    setSelected(null);
                  }}
                >
                  {bi(ex.name)}
                </button>
              ))}
            </div>

            {activeTree && currentTreeNode && (
              <div className="stack" style={{ gap: 6 }}>
                <p style={{ fontSize: '0.85rem' }}>{bi(currentTreeNode.question)}</p>
                <div className="row">
                  <button
                    className="chip chip-ok"
                    onClick={() => {
                      const next = currentTreeNode.yes;
                      setTreeNode(next === 'fix' ? null : next);
                    }}
                  >
                    {t('common.yes')}
                  </button>
                  <button
                    className="chip chip-error"
                    onClick={() => {
                      const next = currentTreeNode.no;
                      setTreeNode(next === 'fix' ? null : next);
                    }}
                  >
                    {t('common.no')}
                  </button>
                </div>
                {!treeNode && currentTreeNode.fix && (
                  <div className="card" style={{ borderColor: 'var(--accent-ok)' }}>
                    <p style={{ fontSize: '0.82rem' }}>{bi(currentTreeNode.fix.text)}</p>
                    <button style={{ fontSize: '0.72rem', marginTop: 6 }} onClick={() => setActiveTree(null)}>
                      {t('common.close')}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Muscle panel */}
          {selected && classification && (
            <div className="card stack">
              <h2 style={{ fontSize: '1rem', fontWeight: 800 }}>{bi(selected.name)}</h2>
              <div className="row" style={{ flexWrap: 'wrap', fontSize: '0.72rem' }}>
                <span className="chip">{t(`anatomy.regions.${selected.region}` as 'anatomy.regions.anterior')}</span>
                <span className="chip">{selected.depth === 'deep' ? t('anatomy.layer.deep') : t('anatomy.layer.superficial')}</span>
                <span className="chip num">{selected.fiberAngleDeg}°</span>
              </div>
              {subs.map((s) => (
                <div key={s.id} className="stack" style={{ gap: 2 }}>
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <strong style={{ fontSize: '0.8rem' }}>{bi(s.name)}</strong>
                    <span className={`chip ${s.evidence === 'HIGH' ? 'chip-ok' : s.evidence === 'MODERATE' ? 'chip-data' : 'chip-warn'}`}>
                      {t(`common.evidence.${s.evidence.toLowerCase()}` as 'common.evidence.high')}
                    </span>
                  </div>
                  {s.actions.map((a, i) => (
                    <span key={i} style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      • {bi(a)}
                    </span>
                  ))}
                </div>
              ))}

              {(['target', 'synergist', 'stabilizer'] as const).map((role) => {
                const list = classification[role];
                if (!list.length) return null;
                return (
                  <div key={role} className="stack" style={{ gap: 2 }}>
                    <strong style={{ fontSize: '0.78rem', color: role === 'target' ? 'var(--accent-ok)' : 'var(--text-muted)' }}>
                      {t(`anatomy.${role}` as 'anatomy.target')} ({list.length})
                    </strong>
                    <div className="row" style={{ flexWrap: 'wrap' }}>
                      {list.slice(0, 8).map((ex) => {
                        const contraindicated = painShield && painResult.contraindicated.some((c) => c.id === ex.id);
                        return (
                          <span key={ex.id} className={`chip ${contraindicated ? 'chip-error' : ''}`} title={contraindicated ? t('anatomy.contraindicated') : undefined}>
                            {contraindicated && '🛡 '}
                            {bi(ex.name)}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {painShield && painResult.protocols.length > 0 && (
                <div className="stack" style={{ gap: 2 }}>
                  <strong style={{ fontSize: '0.78rem', color: 'var(--accent-warn)' }}>{t('anatomy.protocol')}</strong>
                  {painResult.protocols.map((p, i) => (
                    <span key={i} style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      {p}
                    </span>
                  ))}
                </div>
              )}
            </div>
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