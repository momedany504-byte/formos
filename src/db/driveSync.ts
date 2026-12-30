// Tier 1 — OPTIONAL Google Drive sync ($0 storage on the owner's own quota).
// Scope: https://www.googleapis.com/auth/drive.appdata ONLY (hidden appDataFolder).
// If VITE_GOOGLE_CLIENT_ID is missing/invalid, the entire Tier 1 UI is hidden gracefully.

import { exportAll, gymosToBytes, bytesToGymos } from './gymosExport';
import { makeDeviceId } from './indexeddb';

const CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined) ?? '';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const BACKUP_FILE = (deviceId: string, ts: number) => `gymos-backup-${deviceId}-${ts}.json.gz`;

export function driveSyncAvailable(): boolean {
  return typeof CLIENT_ID === 'string' && /^[0-9]+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(CLIENT_ID.trim());
}

let tokenClient: { requestAccessToken: (o?: object) => void } | null = null;
let accessToken: string | null = null;
let tokenExpiry = 0;

/** Loads the GIS script lazily and wires the token client. Returns false when unavailable. */
export function initGoogleAuth(): Promise<boolean> {
  return new Promise((resolve) => {
    if (!driveSyncAvailable()) return resolve(false);
    const w = window as unknown as { google?: { accounts?: { oauth2?: { initTokenClient: (o: object) => unknown } } } };
    const tryInit = () => {
      if (w.google?.accounts?.oauth2) {
        tokenClient = w.google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID,
          scope: SCOPE,
          callback: (resp: { access_token?: string; expires_in?: number }) => {
            if (resp?.access_token) {
              accessToken = resp.access_token;
              tokenExpiry = Date.now() + (resp.expires_in ?? 3000) * 1000;
              (window as unknown as { __formosDriveAuth?: boolean }).__formosDriveAuth = true;
            }
          },
        }) as { requestAccessToken: (o?: object) => void };
        return resolve(true);
      }
      return resolve(false);
    };
    if (w.google?.accounts?.oauth2) return tryInit();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = tryInit;
    s.onerror = () => resolve(false);
    document.head.appendChild(s);
  });
}

export function isSignedIn(): boolean {
  return Boolean(accessToken && Date.now() < tokenExpiry);
}

export function signIn(): void {
  tokenClient?.requestAccessToken({ prompt: '' });
}

export function signOut(): void {
  accessToken = null;
  tokenExpiry = 0;
  (window as unknown as { __formosDriveAuth?: boolean }).__formosDriveAuth = false;
}

async function authedFetch(url: string, init: RequestInit = {}, attempt = 0): Promise<Response> {
  // Silent refresh when near expiry.
  if (accessToken && tokenExpiry - Date.now() < 60_000) {
    tokenClient?.requestAccessToken({ prompt: '' });
    await new Promise((r) => setTimeout(r, 300));
  }
  const res = await fetch(url, { ...init, headers: { ...(init.headers ?? {}), Authorization: `Bearer ${accessToken}` } });
  if ((res.status === 429 || res.status === 503) && attempt < 5) {
    const delay = Math.min(1000 * 2 ** attempt, 60_000); // 1s,2s,4s,8s… cap 60s, max 5 retries
    await new Promise((r) => setTimeout(r, delay));
    return authedFetch(url, init, attempt + 1);
  }
  return res;
}

export interface DriveFileMeta {
  id: string;
  name: string;
  createdTime: string;
  size?: string;
}

export async function listBackups(): Promise<DriveFileMeta[]> {
  if (!isSignedIn()) return [];
  const q = encodeURIComponent("name contains 'gymos-backup-' and trashed = false");
  const res = await authedFetch(`https://www.googleapis.com/drive/v3/files?spaces=appDataFolder&q=${q}&orderBy=createdTime desc&pageSize=20`);
  if (!res.ok) return [];
  const json = (await res.json()) as { files?: DriveFileMeta[] };
  return json.files ?? [];
}

/** Backup: gzip full export → upload into appDataFolder. Returns file id or null. */
export async function backupToDrive(): Promise<{ ok: boolean; fileId?: string; error?: string }> {
  if (!isSignedIn()) return { ok: false, error: 'not_signed_in' };
  try {
    const file = await exportAll();
    const bytes = gymosToBytes(file);
    const name = BACKUP_FILE(makeDeviceId(), Date.now());
    const boundary = 'formos_boundary';
    const meta = JSON.stringify({ name, parents: undefined, mimeType: 'application/gzip', appProperties: { deviceId: file.deviceId } });
    const blob = new Blob(
      [
        `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/gzip\r\n\r\n`,
        bytes as unknown as BlobPart,
        `\r\n--${boundary}--`,
      ],
      { type: `multipart/related; boundary=${boundary}` },
    );
    const res = await authedFetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&spaces=appDataFolder', {
      method: 'POST',
      body: blob,
    });
    if (!res.ok) return { ok: false, error: `drive_${res.status}` };
    const json = (await res.json()) as { id: string };
    localStorage.setItem('formos-last-backup', String(Date.now()));
    return { ok: true, fileId: json.id };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

export function lastBackupAt(): number {
  return Number(localStorage.getItem('formos-last-backup') ?? 0);
}

/** Restore: download a backup file and parse it. Concurrent-device conflicts are surfaced, never auto-merged destructively. */
export async function restoreFromDrive(fileId: string): Promise<ReturnType<typeof bytesToGymos> | null> {
  if (!isSignedIn()) return null;
  const res = await authedFetch(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&spaces=appDataFolder`);
  if (!res.ok) return null;
  const buf = new Uint8Array(await res.arrayBuffer());
  return bytesToGymos(buf);
}

export function autoBackupDue(): boolean {
  return Date.now() - lastBackupAt() > 24 * 3600 * 1000;
}
