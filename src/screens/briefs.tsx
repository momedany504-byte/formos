// Briefs & Share (§9.8) — PDF via @media print CSS ONLY (pdfmake/jsPDF banned),
// share cards rendered via Canvas (9:16 + 1:1), Web Share API with PNG download fallback,
// free-form coach identity stamped on exports. No watermarks on the user's data.

import { useEffect, useRef, useState } from 'react';
import { useLang } from '../i18n/useLang';
import { useSettings } from '../state/settingsStore';
import { useSession } from '../state/sessionStore';
import { useProgram } from '../state/programStore';
import { TOKENS } from '../styles/tokens';
import exercisesJson from '../data/exercises.json';
import type { Exercise } from '../types';

const exercises = exercisesJson as Exercise[];

type BriefType = 'program' | 'diet' | 'session';

export function Briefs() {
  const { t, bi, fmt, lang } = useLang();
  const settings = useSettings();
  const { program } = useProgram();
  const history = useSession((s) => s.history);
  const loadHistory = useSession((s) => s.loadHistory);
  const [type, setType] = useState<BriefType>('program');
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [cardRatio, setCardRatio] = useState<'9:16' | '1:1'>('9:16');

  // Load history once for the session brief.
  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const latestSession = history[0];

  const drawCard = async (): Promise<Blob | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const W = cardRatio === '9:16' ? 1080 : 1080;
    const H = cardRatio === '9:16' ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d')!;
    // Brand palette background
    ctx.fillStyle = TOKENS.bgOled;
    ctx.fillRect(0, 0, W, H);
    // Accent frame
    ctx.strokeStyle = TOKENS.accentData;
    ctx.lineWidth = 6;
    ctx.strokeRect(40, 40, W - 80, H - 80);

    ctx.fillStyle = TOKENS.textPrimary;
    ctx.textAlign = cardRatio === '9:16' ? 'center' : 'center';
    ctx.font = `800 ${W * 0.07}px Inter, Cairo, sans-serif`;
    ctx.fillText('FORMOS', W / 2, H * 0.14);
    ctx.font = `400 ${W * 0.032}px Inter, Cairo, sans-serif`;
    ctx.fillStyle = TOKENS.textMuted;
    ctx.fillText(lang === 'ar' ? 'خطة التمرين' : 'Training Plan', W / 2, H * 0.19);

    // Body: program days or session summary
    ctx.font = `600 ${W * 0.04}px Inter, Cairo, sans-serif`;
    let y = H * 0.28;
    const lines: string[] = [];
    if (type === 'program' && program) {
      lines.push(lang === 'ar' ? program.nameAr : program.nameEn);
      for (const d of program.days) {
        lines.push(`— ${lang === 'ar' ? d.nameAr : d.nameEn}`);
        for (const exId of d.exercises.slice(0, 6)) {
          const ex = exercises.find((e) => e.id === exId);
          if (ex) lines.push(`  • ${bi(ex.name)}`);
        }
      }
    } else if (type === 'session' && latestSession) {
      lines.push(new Date(latestSession.dateISO).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US'));
      for (const set of latestSession.exercises.slice(0, 10)) {
        const ex = exercises.find((e) => e.id === set.exerciseId);
        if (ex) lines.push(`• ${bi(ex.name)} — ${fmt(set.reps)} × ${fmt(set.weightKgL ?? 0)}`);
      }
    } else {
      lines.push(lang === 'ar' ? 'يوم غذائي' : 'Diet day');
    }
    ctx.fillStyle = TOKENS.textPrimary;
    for (const line of lines.slice(0, 14)) {
      ctx.fillText(line.slice(0, 40), W / 2, y);
      y += H * 0.045;
    }

    // Coach identity stamp (free-form, no watermark engine)
    if (settings.coach.name) {
      ctx.font = `600 ${W * 0.03}px Inter, Cairo, sans-serif`;
      ctx.fillStyle = TOKENS.accentData;
      ctx.fillText(settings.coach.name, W / 2, H * 0.86);
      if (settings.coach.instagram) {
        ctx.font = `400 ${W * 0.024}px Inter, Cairo, sans-serif`;
        ctx.fillStyle = TOKENS.textMuted;
        ctx.fillText(settings.coach.instagram, W / 2, H * 0.89);
      }
    }
    // Footer — brand line only, never on the user's data itself
    ctx.font = `400 ${W * 0.024}px Inter, Cairo, sans-serif`;
    ctx.fillStyle = TOKENS.textMuted;
    ctx.fillText(t('briefs.madeWith'), W / 2, H * 0.95);

    return new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  };

  const shareCard = async () => {
    const blob = await drawCard();
    if (!blob) return;
    const file = new File([blob], `formos-card-${Date.now()}.png`, { type: 'image/png' });
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: 'FORMOS' });
        return;
      } catch {
        /* fall through to download */
      }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = file.name;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="stack">
      <div className="no-print stack">
        <h1 style={{ fontSize: '1.15rem', fontWeight: 800 }}>{t('briefs.title')}</h1>

        <div className="card stack">
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('briefs.type')}</h2>
          <div className="row">
            {(['program', 'diet', 'session'] as const).map((ty) => (
              <button key={ty} className={`chip ${type === ty ? 'chip-data' : ''}`} onClick={() => setType(ty)}>
                {t(`briefs.type.${ty}` as 'briefs.type.program')}
              </button>
            ))}
          </div>
        </div>

        <div className="card stack">
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('briefs.coachIdentity')}</h2>
          <label className="stack" style={{ gap: 4 }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{t('briefs.coachName')}</span>
            <input value={settings.coach.name} onChange={(e) => settings.set({ coach: { ...settings.coach, name: e.target.value } })} />
          </label>
          <label className="stack" style={{ gap: 4 }}>
            <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{t('briefs.coachInstagram')}</span>
            <input value={settings.coach.instagram ?? ''} onChange={(e) => settings.set({ coach: { ...settings.coach, instagram: e.target.value } })} />
          </label>
          <p style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t('briefs.coachNote')}</p>
        </div>

        <div className="card row" style={{ justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <div className="stack" style={{ gap: 2 }}>
            <button className="btn-primary" onClick={() => window.print()}>
              🖨 {t('briefs.print')}
            </button>
            <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{t('briefs.printNote')}</span>
          </div>
          <div className="stack" style={{ gap: 4 }}>
            <div className="row">
              <button className={`chip ${cardRatio === '9:16' ? 'chip-data' : ''}`} onClick={() => setCardRatio('9:16')}>
                9:16
              </button>
              <button className={`chip ${cardRatio === '1:1' ? 'chip-data' : ''}`} onClick={() => setCardRatio('1:1')}>
                1:1
              </button>
            </div>
            <button className="btn-primary" onClick={() => void shareCard()}>
              {t('briefs.share')} / {t('briefs.download')}
            </button>
          </div>
        </div>
      </div>

      {/* Hidden canvas for share-card rendering */}
      <canvas ref={canvasRef} style={{ display: 'none' }} />

      {/* The printable brief — rendered by @media print CSS only */}
      <div className="print-brief" dir={lang === 'ar' ? 'rtl' : 'ltr'} style={{ display: 'none' }}>
        <h1 style={{ fontSize: '18pt', marginBottom: 8 }}>
          FORMOS — {type === 'program' ? (lang === 'ar' ? 'برنامج' : 'Program') : type === 'diet' ? (lang === 'ar' ? 'يوم غذائي' : 'Diet day') : (lang === 'ar' ? 'ملخص جلسة' : 'Session summary')}
        </h1>
        {settings.coach.name && <p style={{ fontSize: '10pt' }}>{settings.coach.name}{settings.coach.instagram ? ` · ${settings.coach.instagram}` : ''}</p>}

        {type === 'program' && program && (
          <table>
            <thead>
              <tr>
                <th>{lang === 'ar' ? 'اليوم' : 'Day'}</th>
                <th>{lang === 'ar' ? 'التمرين' : 'Exercise'}</th>
                <th>{lang === 'ar' ? 'سِتات' : 'Sets'}</th>
                <th>{lang === 'ar' ? 'تكرارات' : 'Reps'}</th>
              </tr>
            </thead>
            <tbody>
              {program.days.map((d, di) =>
                d.exercises.map((exId, ei) => {
                  const ex = exercises.find((e) => e.id === exId);
                  return (
                    <tr key={`${di}_${ei}`} className="print-avoid-break">
                      {ei === 0 && <td rowSpan={d.exercises.length}>{lang === 'ar' ? d.nameAr : d.nameEn}</td>}
                      <td>{ex ? bi(ex.name) : exId}</td>
                      <td className="num">{fmt(d.sets)}</td>
                      <td className="num">{fmt(d.repRange[0])}–{fmt(d.repRange[1])}</td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
        )}

        {type === 'session' && latestSession && (
          <table>
            <thead>
              <tr>
                <th>{lang === 'ar' ? 'التمرين' : 'Exercise'}</th>
                <th>{lang === 'ar' ? 'وزن' : 'Weight'}</th>
                <th>{lang === 'ar' ? 'تكرارات' : 'Reps'}</th>
                <th>RIR</th>
              </tr>
            </thead>
            <tbody>
              {latestSession.exercises.map((set, i) => {
                const ex = exercises.find((e) => e.id === set.exerciseId);
                return (
                  <tr key={i} className="print-avoid-break">
                    <td>{ex ? bi(ex.name) : set.exerciseId}</td>
                    <td className="num">{fmt(set.weightKgL ?? 0)}{set.weightKgR !== undefined ? ` / ${fmt(set.weightKgR)}` : ''}</td>
                    <td className="num">{fmt(set.reps)}</td>
                    <td className="num">{set.rir ?? '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {type === 'diet' && (
          <p>{lang === 'ar' ? 'أضف وجباتك من مركز التغذية ثم اطبع هذا الملخص.' : 'Add your meals in the Nutrition Hub, then print this brief.'}</p>
        )}

        <p style={{ marginTop: 16, fontSize: '9pt' }}>{t('briefs.madeWith')}</p>
      </div>

      <style>{`
        @media print {
          .print-brief { display: block !important; }
        }
      `}</style>
    </div>
  );
}