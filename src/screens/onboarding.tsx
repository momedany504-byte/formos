// Onboarding — <60s single flow. Language → units → goal → experience → equipment →
// injuries → optional quick metrics. No account, ever forced. Skippable (§9.1).

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLang } from '../i18n/useLang';
import { applyDir } from '../i18n/dirManager';
import { useSettings, EQUIPMENT_TAGS } from '../state/settingsStore';
import { LanguageToggle } from '../components/LanguageToggle';
import type { Experience, Goal, JointId } from '../types';

const GOALS: { id: Goal; key: 'onboarding.goal.cut' | 'onboarding.goal.maintain' | 'onboarding.goal.bulk' }[] = [
  { id: 'cut', key: 'onboarding.goal.cut' },
  { id: 'maintain', key: 'onboarding.goal.maintain' },
  { id: 'bulk', key: 'onboarding.goal.bulk' },
];

const EXP: { id: Experience; key: 'onboarding.experience.beginner' | 'onboarding.experience.intermediate' | 'onboarding.experience.advanced' }[] = [
  { id: 'beginner', key: 'onboarding.experience.beginner' },
  { id: 'intermediate', key: 'onboarding.experience.intermediate' },
  { id: 'advanced', key: 'onboarding.experience.advanced' },
];

const JOINTS: { id: JointId; ar: string; en: string }[] = [
  { id: 'shoulder_anterior', ar: ' الكتف الأمامي', en: 'Front shoulder' },
  { id: 'elbow_lateral', ar: 'المرفق الخارجي (تنس)', en: 'Outer elbow (tennis)' },
  { id: 'elbow_medial', ar: 'المرفق الداخلي (جولفر)', en: 'Inner elbow (golfer)' },
  { id: 'lumbar', ar: 'أسفل الظهر', en: 'Lower back' },
  { id: 'knee', ar: 'الركبة', en: 'Knee' },
  { id: 'wrist', ar: 'الرسغ', en: 'Wrist' },
];

export function Onboarding() {
  const { t, lang, setLang } = useLang();
  const nav = useNavigate();
  const settings = useSettings();
  const [step, setStep] = useState(0);
  const [equipment, setEquipment] = useState<string[]>(settings.equipmentProfile);
  const [injuries, setInjuries] = useState<JointId[]>(settings.injuries);
  const [weight, setWeight] = useState(String(settings.weightKg));
  const [height, setHeight] = useState(String(settings.heightCm));
  const [age, setAge] = useState(String(settings.ageYears));

  const steps = 6;
  const finish = () => {
    settings.set({
      onboarded: true,
      equipmentProfile: equipment,
      injuries,
      weightKg: Number(weight) || settings.weightKg,
      heightCm: Number(height) || settings.heightCm,
      ageYears: Number(age) || settings.ageYears,
    });
    nav('/');
  };

  const chip = (active: boolean) =>
    `chip ${active ? 'chip-data' : ''}`;

  return (
    <div style={{ maxWidth: 560, marginInline: 'auto', padding: '1.5rem 1rem', minHeight: '100vh', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1 style={{ fontSize: '1.3rem', fontWeight: 800 }}>
          {t('app.name')} <span style={{ color: 'var(--accent-data)' }}>·</span>{' '}
          <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)', fontWeight: 400 }}>{t('app.tagline')}</span>
        </h1>
        <LanguageToggle
          compact
        />
      </div>
      <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{t('onboarding.subtitle')}</p>

      {step === 0 && (
        <div className="stack">
          <h2 style={{ fontSize: '1rem' }}>{t('onboarding.lang')}</h2>
          <div className="row">
            <button
              className={chip(lang === 'ar')}
              onClick={() => {
                setLang('ar');
                applyDir('ar');
              }}
            >
              العربية
            </button>
            <button
              className={chip(lang === 'en')}
              onClick={() => {
                setLang('en');
                applyDir('en');
              }}
            >
              English
            </button>
          </div>
        </div>
      )}

      {step === 1 && (
        <div className="stack">
          <h2 style={{ fontSize: '1rem' }}>{t('onboarding.goal')}</h2>
          {GOALS.map((g) => (
            <button
              key={g.id}
              className={chip(settings.goal === g.id)}
              style={{ justifyContent: 'flex-start', padding: '0.75rem 1rem' }}
              onClick={() => settings.set({ goal: g.id })}
            >
              {t(g.key)}
            </button>
          ))}
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          <h2 style={{ fontSize: '1rem' }}>{t('onboarding.experience')}</h2>
          {EXP.map((e) => (
            <button
              key={e.id}
              className={chip(settings.experience === e.id)}
              style={{ justifyContent: 'flex-start', padding: '0.75rem 1rem' }}
              onClick={() => settings.set({ experience: e.id })}
            >
              {t(e.key)}
            </button>
          ))}
        </div>
      )}

      {step === 3 && (
        <div className="stack">
          <h2 style={{ fontSize: '1rem' }}>{t('onboarding.equipment')}</h2>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            {EQUIPMENT_TAGS.map((eq) => (
              <button
                key={eq.id}
                className={chip(equipment.includes(eq.id))}
                style={{ cursor: 'pointer' }}
                onClick={() =>
                  setEquipment((prev) => (prev.includes(eq.id) ? prev.filter((x) => x !== eq.id) : [...prev, eq.id]))
                }
              >
                {lang === 'ar' ? eq.ar : eq.en}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 4 && (
        <div className="stack">
          <h2 style={{ fontSize: '1rem' }}>{t('onboarding.injuries')}</h2>
          <div className="row" style={{ flexWrap: 'wrap' }}>
            {JOINTS.map((j) => (
              <button
                key={j.id}
                className={chip(injuries.includes(j.id))}
                style={{ cursor: 'pointer' }}
                onClick={() =>
                  setInjuries((prev) => (prev.includes(j.id) ? prev.filter((x) => x !== j.id) : [...prev, j.id]))
                }
              >
                {lang === 'ar' ? j.ar : j.en}
              </button>
            ))}
          </div>
        </div>
      )}

      {step === 5 && (
        <div className="stack">
          <h2 style={{ fontSize: '1rem' }}>{t('onboarding.metrics')}</h2>
          <label className="stack" style={{ gap: 4 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('onboarding.weight')}</span>
            <input className="num" inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value)} />
          </label>
          <label className="stack" style={{ gap: 4 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('onboarding.height')}</span>
            <input className="num" inputMode="numeric" value={height} onChange={(e) => setHeight(e.target.value)} />
          </label>
          <label className="stack" style={{ gap: 4 }}>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{t('onboarding.age')}</span>
            <input className="num" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} />
          </label>
        </div>
      )}

      <div className="row" style={{ marginTop: 'auto', justifyContent: 'space-between', paddingBottom: '1rem' }}>
        <button onClick={() => (step === 0 ? finish() : setStep(step - 1))} style={{ visibility: step === 0 ? 'hidden' : 'visible' }}>
          {t('common.back')}
        </button>
        <span className="num" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
          {step + 1}/{steps}
        </span>
        {step < steps - 1 ? (
          <button className="btn-primary" onClick={() => setStep(step + 1)}>
            {t('common.next')}
          </button>
        ) : (
          <button className="btn-primary" onClick={finish}>
            {t('onboarding.done')}
          </button>
        )}
      </div>
      <button onClick={finish} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', fontSize: '0.75rem', cursor: 'pointer' }}>
        {t('common.skip')}
      </button>
    </div>
  );
}