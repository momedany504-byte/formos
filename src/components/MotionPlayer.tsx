// FORMOS Motion Player Modal (§5) — sleek 2-frame animated exercise player:
// crossfade between start & end frames, Play/Pause, speed selector,
// instructions, muscle/equipment badges, “أضف لتمريني”.
import { useEffect, useRef, useState } from 'react';
import { X, Play, Pause, Timer, Dumbbell, Target } from 'lucide-react';
import { useLang } from '../i18n/useLang';
import { useSession } from '../state/sessionStore';
import { cacheFrameImage } from '../services/exerciseLibrary';
import type { LibraryExercise } from '../services/exerciseLibrary';
import musclesJson from '../data/muscles.json';
import type { Muscle } from '../types';

const muscles = musclesJson as Muscle[];

const muscleName = (id: string, lang: 'ar' | 'en'): string => {
  const m = muscles.find((x) => x.id === id);
  return m ? (lang === 'ar' ? m.name.ar : m.name.en) : id;
};

const SPEED_MS: Record<string, number> = { Slow: 2600, Normal: 1200, Fast: 600 };

export interface MotionPlayerProps {
  exercise: LibraryExercise;
  open: boolean;
  onClose: () => void;
  onAddToWorkout?: (ex: LibraryExercise) => void;
}

export function MotionPlayer({ exercise, open, onClose, onAddToWorkout }: MotionPlayerProps) {
  const { t, lang } = useLang();
  const addSet = useSession((s) => s.addSet);
  const active = useSession((s) => s.active);
  const [playing, setPlaying] = useState(true);
  const [frame, setFrame] = useState(0);
  const [speed, setSpeed] = useState<'Slow' | 'Normal' | 'Fast'>('Normal');
  const [added, setAdded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const images = exercise.images.slice(0, 2);

  useEffect(() => {
    if (!open) return;
    images.forEach((u) => void cacheFrameImage(u));
    const id = setInterval(() => {
      if (playing) setFrame((f) => 1 - f);
    }, SPEED_MS[speed]);
    return () => clearInterval(id);
  }, [open, playing, speed, images]);

  useEffect(() => {
    if (!added) return;
    timer.current = setTimeout(() => setAdded(false), 1800);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [added]);

  const handleAdd = () => {
    if (active) {
      addSet(exercise.id, { ar: exercise.name.ar, en: exercise.name.en });
      if (onAddToWorkout) onAddToWorkout(exercise);
      setAdded(true);
    } else {
      setAdded(true); // caller may route to /gym
    }
  };

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-[50] bg-black/60 backdrop-blur-sm"
        onClick={onClose}
        style={{ transition: 'opacity 200ms' }}
      />
      <div
        className="fixed z-[51] top-1/2 left-1/2 translate-x-[-50%] translate-y-[-50%] w-full max-w-lg p-1"
        style={{
          background: 'var(--elevated)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          boxShadow: '0 25px 50px -12px rgba(0,0,0,0.6)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <div className="row" style={{ justifyContent: 'space-between', padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)' }}>
          <h2 style={{ fontSize: '1rem', fontWeight: 800 }} className="grow cell-wrap">{exercise.name[lang]}</h2>
          <button className="btn-icon" onClick={onClose}><X size={18} /></button>
        </div>

        {/* Player */}
        <div style={{ aspectRatio: '16 / 9', background: 'var(--bg-oled)', display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', overflow: 'hidden' }}>
          {images.map((src, i) => (
            <img
              key={i}
              src={src}
              alt=""
              style={{
                position: 'absolute',
                inset: 0,
                width: '100%',
                height: '100%',
                objectFit: 'contain',
                opacity: frame === i ? 1 : 0,
                transition: 'opacity 700ms ease',
              }}
            />
          ))}
          {images.length === 0 && (
            <div style={{ color: 'var(--text-muted)', fontSize: '0.75rem' }}>{t('common.loading')}</div>
          )}
          <button
            className="btn-icon"
            style={{ position: 'absolute', insetInlineStart: 10, insetBlockStart: 10, background: 'rgba(0,0,0,0.45)' }}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <div className="row" style={{ position: 'absolute', insetBlockEnd: 10, insetInlineEnd: 10, gap: 6, background: 'rgba(0,0,0,0.45)', padding: '0.25rem 0.6rem', borderRadius: '999px' }}>
            {(['Slow', 'Normal', 'Fast'] as const).map((s) => (
              <button
                key={s}
                className={`chip ${speed === s ? (lang === 'ar' ? 'chip-warn' : 'chip-data') : ''}`}
                style={{ height: 26, padding: '0 0.5rem', fontSize: '0.68rem', background: speed === s ? 'var(--surface)' : 'transparent' }}
                onClick={() => setSpeed(s)}
              >
                <Timer size={12} style={{ marginInlineEnd: 4 }} /> {s}
              </button>
            ))}
          </div>
        </div>

        <div style={{ padding: '0.75rem 1rem', display: 'flex', flexDirection: 'column', gap: 6, overflowY: 'auto', maxHeight: 420 }}>
          {/* Muscles */}
          <div className="row" style={{ flexWrap: 'wrap', gap: 4 }}>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t('common.muscles')}</span>
            {[...exercise.primaryMuscles, ...exercise.secondaryMuscles].map((p, i) => (
              <span key={i} className={`chip ${i < exercise.primaryMuscles.length ? 'chip-ok' : 'chip-data'}`} style={{ fontSize: '0.7rem' }}>
                <Target size={10} style={{ marginInlineEnd: 4 }} /> {muscleName(p.muscleId, lang)}
              </span>
            ))}
          </div>

          {/* Equipment */}
          <div className="row" style={{ flexWrap: 'wrap', gap: 4 }}>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t('common.equipment')}</span>
            {(exercise.equipment.length ? exercise.equipment : ['Bodyweight']).map((eq, i) => (
              <span key={i} className="chip" style={{ fontSize: '0.7rem' }}><Dumbbell size={10} style={{ marginInlineEnd: 4 }} /> {eq}</span>
            ))}
          </div>
          <span className={`chip ${exercise.difficulty === 1 ? 'chip-ok' : exercise.difficulty === 2 ? 'chip-data' : 'chip-warn'}`} style={{ fontSize: '0.7rem', alignSelf: 'flex-start' }}>
            {t('common.difficulty')} {exercise.difficulty}
          </span>

          {/* Instructions */}
          <div className="stack" style={{ gap: 4 }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>{t('anatomy.motion.instructions')}</span>
            {exercise.instructions.map((step, i) => (
              <div key={i} className="row cell-wrap" style={{ gap: 6, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                <span style={{ color: 'var(--accent-data)', fontSize: '0.75rem' }}>{i + 1}</span>
                <span>{step}</span>
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            <button
              className="btn-primary"
              onClick={handleAdd}
              style={{ width: '100%', height: 44 }}
            >
              {t('anatomy.addWorkout')}
            </button>
            {!active && (
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textAlign: 'center' }}>
                {t('anatomy.noSessionYet')}
              </span>
            )}
          </div>
          {added && (
            <div style={{ fontSize: '0.72rem', color: 'var(--accent-ok)', marginTop: 6, textAlign: 'center', animation: 'none' }}>{t('food.added')}</div>
          )}
        </div>
      </div>
    </>
  );
}