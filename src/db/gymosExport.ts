// One-click export/import: full DB → JSON → gzip → `.gymos` file.
// Import validates schemaVersion, migrates, merges LWW per entity — never destroys silently.

import { gzip, ungzip } from 'pako';
import { getDB, SCHEMA_VERSION, makeDeviceId, type StoredSession, type StoredMetric, type ProfileDoc, type ProgramDoc } from './indexeddb';
import { lww } from './autoSave';

export interface GymosFile {
  format: 'formos-gymos';
  schemaVersion: number;
  exportedAt: number;
  deviceId: string;
  data: {
    sessions: StoredSession[];
    metrics: StoredMetric[];
    profile: ProfileDoc | null;
    programs: ProgramDoc[];
  };
}

export async function exportAll(): Promise<GymosFile> {
  const db = getDB();
  const data: GymosFile['data'] = { sessions: [], metrics: [], profile: null, programs: [] };
  if (db) {
    [data.sessions, data.metrics, data.programs] = await Promise.all([
      db.sessions.toArray(),
      db.metrics.toArray(),
      db.programs.toArray(),
    ]);
    data.profile = (await db.profile.get('profile')) ?? null;
  }
  return {
    format: 'formos-gymos',
    schemaVersion: SCHEMA_VERSION,
    exportedAt: Date.now(),
    deviceId: makeDeviceId(),
    data,
  };
}

export type ImportResult =
  | { ok: true; merged: { sessions: number; metrics: number; programs: number; profile: boolean } }
  | { ok: false; reason: 'bad_format' | 'future_schema'; message?: string };

/** Merge an imported snapshot into the local DB with LWW per entity. Never silently destroys. */
export async function importGymos(file: GymosFile): Promise<ImportResult> {
  if (file?.format !== 'formos-gymos' || !file.data) return { ok: false, reason: 'bad_format' };
  if (file.schemaVersion > SCHEMA_VERSION) {
    return { ok: false, reason: 'future_schema' };
  }
  // Migration path for older schemaVersions would run here (stub: v1 is the first).
  const db = getDB();
  if (!db) return { ok: false, reason: 'bad_format', message: 'no local db' };

  let merged = { sessions: 0, metrics: 0, programs: 0, profile: false };
  await db.transaction('rw', [db.sessions, db.metrics, db.programs, db.profile], async () => {
    for (const s of file.data.sessions) {
      const existing = await db.sessions.get(s.id);
      await db.sessions.put(lww(existing ?? s, { ...s, deviceId: s.deviceId || file.deviceId }));
      if (existing) merged.sessions++;
    }
    for (const m of file.data.metrics) {
      const existing = await db.metrics.get(m.id);
      await db.metrics.put(lww(existing ?? m, m));
      if (existing) merged.metrics++;
    }
    for (const p of file.data.programs) {
      const existing = await db.programs.get(p.id);
      await db.programs.put(lww(existing ?? p, p));
      if (existing) merged.programs++;
    }
    if (file.data.profile) {
      const existing = await db.profile.get('profile');
      await db.profile.put(lww(existing ?? file.data.profile, file.data.profile));
      merged.profile = true;
    }
  });
  return { ok: true, merged };
}

export function gymosToBytes(file: GymosFile): Uint8Array {
  const json = JSON.stringify(file);
  return gzip(json);
}

export function bytesToGymos(bytes: Uint8Array): GymosFile {
  const raw = ungzip(bytes);
  const json = new TextDecoder().decode(raw);
  return JSON.parse(json) as GymosFile;
}

export async function downloadGymos(): Promise<string> {
  const file = await exportAll();
  const bytes = gymosToBytes(file);
  const filename = `formos-backup-${file.deviceId}-${new Date().toISOString().slice(0, 10)}.gymos`;
  // Prefer File System Access API when available, fall back to <a download>.
  if ('showSaveFilePicker' in window) {
    try {
      const handle = await (window as unknown as { showSaveFilePicker: (o: object) => Promise<FileSystemFileHandle> }).showSaveFilePicker({
        suggestedName: filename,
        types: [{ description: 'FORMOS backup', accept: { 'application/octet-stream': ['gymos'] } }],
      });
      const w = await handle.createWritable();
      await w.write(new Blob([bytes as BlobPart]));
      await w.close();
      return filename;
    } catch {
      /* user cancelled or unsupported — fall through */
    }
  }
  const blob = new Blob([bytes as BlobPart], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}

export async function readGymosFile(f: File): Promise<GymosFile> {
  const buf = new Uint8Array(await f.arrayBuffer());
  return bytesToGymos(buf);
}