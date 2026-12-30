// Settings (§9.9) — language & numerals, units, equipment, injuries, .gymos
// export/import, QR transfer, Tier 1 Google sync (hidden when client id unset),
// data wipe with typed confirmation, credits link.

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLang } from '../i18n/useLang';
import { useSettings, EQUIPMENT_TAGS } from '../state/settingsStore';
import { useSync } from '../state/syncStore';
import { downloadGymos, readGymosFile, importGymos } from '../db/gymosExport';
import { encodeQrPayload, decodeQrPayload, qrSizeBytes, renderQr, QR_SAFE_LIMIT_BYTES, type QrPayload } from '../db/qrTransfer';
import { driveSyncAvailable, initGoogleAuth, signIn, signOut, backupToDrive, lastBackupAt, listBackups, restoreFromDrive, type DriveFileMeta } from '../db/driveSync';
import { useProgram } from '../state/programStore';
import type { ProgramDoc } from '../db/indexeddb';
import { LanguageToggle } from '../components/LanguageToggle';
import type { JointId } from '../types';

const JOINTS: { id: JointId; ar: string; en: string }[] = [
  { id: 'shoulder_anterior', ar: 'الكتف الأمامي', en: 'Front shoulder' },
  { id: 'elbow_lateral', ar: 'المرفق الخارجي', en: 'Lateral elbow' },
  { id: 'elbow_medial', ar: 'المرفق الداخلي', en: 'Medial elbow' },
  { id: 'lumbar', ar: 'أسفل الظهر', en: 'Lower back' },
  { id: 'knee', ar: 'الركبة', en: 'Knee' },
  { id: 'wrist', ar: 'الرسغ', en: 'Wrist' },
];

export function Settings() {
  const { t, fmt, lang, numerals, setNumerals } = useLang();
  const settings = useSettings();
  const sync = useSync();
  const { program } = useProgram();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const qrInputRef = useRef<HTMLInputElement>(null);
  const [qrText, setQrText] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [qrError, setQrError] = useState('');
  const [importError, setImportError] = useState('');
  const [wipeText, setWipeText] = useState('');
  const [driveFiles, setDriveFiles] = useState<DriveFileMeta[]>([]);
  const qrCanvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    sync.refresh();
    if (driveSyncAvailable()) void initGoogleAuth();
  }, [sync]);

  const generateQr = async () => {
    setQrError('');
    if (!program) {
      setQrError(t('settings.qrNoProgram'));
      return;
    }
    const payload: QrPayload<{ nameAr: string; nameEn: string; days: ProgramDoc['days'] }> = {
      format: 'formos-qr',
      kind: 'program',
      createdAt: Date.now(),
      deviceId: localStorage.getItem('formos-device-id') ?? 'unknown',
      payload: { nameAr: program.nameAr, nameEn: program.nameEn, days: program.days },
    };
    const text = encodeQrPayload(payload);
    const size = qrSizeBytes(payload);
    if (size > QR_SAFE_LIMIT_BYTES) {
      setQrError(t('settings.qrTooBig'));
      return;
    }
    setQrText(text);
    if (qrCanvasRef.current) {
      await renderQr(text, qrCanvasRef.current);
      setQrDataUrl(qrCanvasRef.current.toDataURL('image/png'));
    }
  };

  const onImportFile = async (f: File) => {
    setImportError('');
    try {
      const file = await readGymosFile(f);
      const result = await importGymos(file);
      if (!result.ok) {
        setImportError(result.reason === 'future_schema' ? t('settings.schemaFuture') : t('errors.generic'));
        return;
      }
      alert(t('common.done'));
      location.reload();
    } catch {
      setImportError(t('errors.generic'));
    }
  };

  const onScanFile = async (f: File) => {
    const { scanQrFromFile } = await import('../db/qrTransfer');
    const text = await scanQrFromFile(f);
    if (!text) {
      setQrError(t('errors.generic'));
      return;
    }
    const decoded = decodeQrPayload<unknown>(text);
    if (!decoded) {
      setQrError(t('errors.generic'));
      return;
    }
    // LWW merge through the same import path as .gymos.
    const { getDB } = await import('../db/indexeddb');
    const db = getDB();
    if (db && decoded.kind === 'program') {
      const p = decoded.payload as { nameAr: string; nameEn: string; days: ProgramDoc['days'] };
      await db.programs.put({
        id: `prog_qr_${Date.now().toString(36)}`,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        splitId: 'qr',
        days: p.days,
        updatedAt: Date.now(),
        deviceId: decoded.deviceId,
        version: 1,
      });
      alert(t('common.done'));
      location.reload();
    }
  };

  const doBackup = async () => {
    const r = await backupToDrive();
    if (!r.ok) alert(t('errors.generic'));
    else sync.refresh();
  };

  const doRestore = async (fileId: string) => {
    const gymos = await restoreFromDrive(fileId);
    if (!gymos) return;
    const result = await importGymos(gymos);
    if (result.ok) location.reload();
    else alert(result.reason === 'future_schema' ? t('settings.schemaFuture') : t('errors.generic'));
  };

  const wipe = () => {
    if (wipeText !== 'WIPE') return;
    localStorage.clear();
    indexedDB.deleteDatabase('formos-db');
    indexedDB.deleteDatabase('formos-assets-db');
    location.reload();
  };

  return (
    <div className="stack" style={{ maxWidth: 640, marginInline: 'auto' }}>
      <h1 style={{ fontSize: '1.15rem', fontWeight: 800 }}>{t('settings.title')}</h1>

      {/* Language & numerals */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('settings.language')}</h2>
        <div className="row">
          <LanguageToggle />
          <button className={`chip ${numerals === 'latin' ? 'chip-data' : ''}`} onClick={() => setNumerals('latin')}>
            {t('settings.numerals.latin')}
          </button>
          <button className={`chip ${numerals === 'arab' ? 'chip-data' : ''}`} onClick={() => setNumerals('arab')}>
            {t('settings.numerals.arab')}
          </button>
        </div>
        <div className="row">
          <button className={`chip ${settings.units === 'metric' ? 'chip-data' : ''}`} onClick={() => settings.set({ units: 'metric' })}>
            {t('onboarding.units.metric')}
          </button>
          <button className={`chip ${settings.units === 'imperial' ? 'chip-data' : ''}`} onClick={() => settings.set({ units: 'imperial' })}>
            {t('onboarding.units.imperial')}
          </button>
        </div>
      </div>

      {/* Equipment */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('settings.equipment')}</h2>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {EQUIPMENT_TAGS.map((eq) => (
            <button
              key={eq.id}
              className={`chip ${settings.equipmentProfile.includes(eq.id) ? 'chip-data' : ''}`}
              style={{ cursor: 'pointer' }}
              onClick={() =>
                settings.set({
                  equipmentProfile: settings.equipmentProfile.includes(eq.id)
                    ? settings.equipmentProfile.filter((x) => x !== eq.id)
                    : [...settings.equipmentProfile, eq.id],
                })
              }
            >
              {lang === 'ar' ? eq.ar : eq.en}
            </button>
          ))}
        </div>
      </div>

      {/* Injuries */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('settings.injuries')}</h2>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          {JOINTS.map((j) => (
            <button
              key={j.id}
              className={`chip ${settings.injuries.includes(j.id) ? 'chip-warn' : ''}`}
              style={{ cursor: 'pointer' }}
              onClick={() =>
                settings.set({
                  injuries: settings.injuries.includes(j.id)
                    ? settings.injuries.filter((x) => x !== j.id)
                    : [...settings.injuries, j.id],
                })
              }
            >
              {lang === 'ar' ? j.ar : j.en}
            </button>
          ))}
        </div>
      </div>

      {/* Data */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('settings.data')}</h2>
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <button className="btn-primary" onClick={() => void downloadGymos()}>
            ⬇ {t('settings.export')}
          </button>
          <button onClick={() => fileInputRef.current?.click()}>⬆ {t('settings.import')}</button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".gymos"
            style={{ display: 'none' }}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onImportFile(f);
            }}
          />
        </div>
        {importError && <span className="chip chip-error">{importError}</span>}

        {/* QR transfer */}
        <div className="stack" style={{ gap: 6, borderTop: '1px solid var(--border)', paddingTop: 8 }}>
          <strong style={{ fontSize: '0.82rem' }}>{t('settings.qr')}</strong>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('settings.qrNote')}</span>
          <div className="row">
            <button onClick={() => void generateQr()}>{t('settings.qrGenerate')}</button>
            <button onClick={() => qrInputRef.current?.click()}>{t('settings.qrScan')}</button>
            <input
              ref={qrInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void onScanFile(f);
              }}
            />
          </div>
          {qrError && <span className="chip chip-warn">{qrError}</span>}
          {qrDataUrl && (
            <div className="stack" style={{ gap: 4 }}>
              <img src={qrDataUrl} alt="QR" style={{ width: 220, height: 220, imageRendering: 'pixelated', borderRadius: 8 }} />
              <span className="num" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                {t('settings.qrSize')}: {fmt(qrText.length)} B
              </span>
            </div>
          )}
          <canvas ref={qrCanvasRef} style={{ display: 'none' }} />
        </div>
      </div>

      {/* Tier 1 — Google Drive (hidden gracefully when client id unset) */}
      {sync.driveAvailable && (
        <div className="card stack">
          <h2 style={{ fontSize: '0.9rem', fontWeight: 700 }}>{t('settings.googleSync')}</h2>
          <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('settings.googleSyncNote')}</span>
          {!sync.signedIn ? (
            <button className="btn-primary" onClick={() => signIn()}>{t('settings.googleSignIn')}</button>
          ) : (
            <>
              <div className="row">
                <button onClick={() => void doBackup()}>{t('settings.googleBackupNow')}</button>
                <button onClick={signOut}>{t('settings.googleSignOut')}</button>
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                {t('settings.googleLastBackup')}:{' '}
                {lastBackupAt() ? new Date(lastBackupAt()).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US') : t('settings.googleNever')}
              </span>
              <div className="stack" style={{ gap: 4 }}>
                <strong style={{ fontSize: '0.78rem' }}>{t('settings.googleRestore')}</strong>
                {driveFiles.length === 0 && (
                  <button style={{ fontSize: '0.7rem' }} onClick={() => void listBackups().then(setDriveFiles)}>
                    …
                  </button>
                )}
                {driveFiles.map((f) => (
                  <div key={f.id} className="row num" style={{ justifyContent: 'space-between', fontSize: '0.72rem' }}>
                    <span className="cell-wrap">{f.name}</span>
                    <span className="row">
                      <span>{new Date(f.createdTime).toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')}</span>
                      <button style={{ fontSize: '0.65rem' }} onClick={() => void doRestore(f.id)}>
                        {t('settings.googleRestore')}
                      </button>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* Wipe */}
      <div className="card stack">
        <h2 style={{ fontSize: '0.9rem', fontWeight: 700, color: 'var(--accent-error)' }}>{t('settings.wipe')}</h2>
        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{t('settings.wipeHint')}</span>
        <input placeholder={t('settings.wipeConfirm')} value={wipeText} onChange={(e) => setWipeText(e.target.value)} />
        <button className="btn-danger" disabled={wipeText !== 'WIPE'} onClick={wipe} style={{ opacity: wipeText === 'WIPE' ? 1 : 0.4 }}>
          {t('settings.wipe')}
        </button>
      </div>

      <div className="row" style={{ justifyContent: 'space-between', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
        <span className="num">
          {t('settings.version')}: 1 · {t('settings.device')}: {localStorage.getItem('formos-device-id')?.slice(0, 12)}
        </span>
        <Link to="/credits" style={{ color: 'var(--accent-data)' }}>
          {t('nav.credits')}
        </Link>
      </div>
      <button
        style={{ fontSize: '0.75rem' }}
        onClick={() => {
          settings.set({ onboarded: false });
          location.hash = '#/onboarding';
        }}
      >
        {t('common.edit')} — {t('onboarding.title')}
      </button>
      <p style={{ fontSize: '0.65rem', color: 'var(--text-muted)', textAlign: 'center', paddingBottom: 12 }}>
        {t('app.freeForever')}
      </p>
    </div>
  );
}