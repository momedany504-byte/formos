// Debounced auto-save: every mutation writes to IndexedDB, debounced 500ms per store.
// Conflict resolution: Last-Write-Wins keyed by deviceId + monotonic version.

import { getDB, memoryStore, isIdbAvailable, type StoredSession, type StoredMetric, type ProfileDoc, type ProgramDoc } from './indexeddb';

const DEBOUNCE_MS = 500;
const timers = new Map<string, ReturnType<typeof setTimeout>>();
const pending = new Map<string, unknown>();

function now(): number {
  return Date.now();
}

export function nextVersion(prev: number | undefined): number {
  return (prev ?? 0) + 1;
}

/** LWW merge of two entity versions — deterministic: higher (version, updatedAt) wins; ties → later deviceId lexicographic for stability. */
export function lww<T extends { version?: number; updatedAt: number; deviceId: string }>(a: T, b: T): T {
  const av = a.version ?? 1;
  const bv = b.version ?? 1;
  if (av !== bv) return av > bv ? a : b;
  if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt ? a : b;
  return a.deviceId >= b.deviceId ? a : b;
}

export async function saveSession(session: StoredSession): Promise<void> {
  const db = getDB();
  if (!db) {
    memoryStore.sessions.set(session.id, session);
    return;
  }
  const existing = await db.sessions.get(session.id);
  const merged = existing ? lww(existing, session) : session;
  await db.sessions.put({ ...merged, version: nextVersion(existing?.version), updatedAt: now(), deviceId: merged.deviceId });
}

export async function saveMetric(metric: StoredMetric): Promise<void> {
  const db = getDB();
  if (!db) {
    memoryStore.metrics.set(metric.id, metric);
    return;
  }
  const existing = await db.metrics.get(metric.id);
  const merged = existing ? lww(existing as StoredMetric & { version?: number }, metric as StoredMetric & { version?: number }) : metric;
  await db.metrics.put(merged as StoredMetric);
}

/** Debounced wrapper — coalesces rapid mutations (e.g. logging sets quickly). */
export function debounceSave(key: string, fn: () => Promise<void>): void {
  pending.set(key, fn);
  const existing = timers.get(key);
  if (existing) clearTimeout(existing);
  timers.set(
    key,
    setTimeout(async () => {
      timers.delete(key);
      const task = pending.get(key) as (() => Promise<void>) | undefined;
      pending.delete(key);
      if (task) {
        try {
          await task();
        } catch (e) {
          console.warn('autosave failed', e);
        }
      }
    }, DEBOUNCE_MS),
  );
}

export async function flushAll(): Promise<void> {
  for (const [key, timer] of timers) {
    clearTimeout(timer);
    const task = pending.get(key) as (() => Promise<void>) | undefined;
    if (task) await task();
  }
  timers.clear();
  pending.clear();
}

export async function loadAll(): Promise<{ sessions: StoredSession[]; metrics: StoredMetric[]; profile: ProfileDoc | null; programs: ProgramDoc[] }> {
  if (!isIdbAvailable()) {
    return {
      sessions: [...memoryStore.sessions.values()],
      metrics: [...memoryStore.metrics.values()],
      profile: memoryStore.profile,
      programs: [...memoryStore.programs.values()],
    };
  }
  const db = getDB()!;
  const [sessions, metrics, profile, programs] = await Promise.all([
    db.sessions.toArray(),
    db.metrics.toArray(),
    db.profile.get('profile'),
    db.programs.toArray(),
  ]);
  return { sessions, metrics, profile: profile ?? null, programs };
}