// Sync store — Tier 0 status + Tier 1 Drive state.

import { create } from 'zustand';
import type { SyncSnapshot } from '../types';
import { isIdbAvailable } from '../db/indexeddb';
import { driveSyncAvailable, isSignedIn, lastBackupAt, listBackups, type DriveFileMeta } from '../db/driveSync';

export interface SyncState {
  idbOk: boolean;
  driveAvailable: boolean;
  signedIn: boolean;
  lastBackupAt: number;
  driveFiles: DriveFileMeta[];
  pendingSnapshots: SyncSnapshot[]; // queued while offline
  online: boolean;
  refresh: () => void;
  setDriveFiles: (f: DriveFileMeta[]) => void;
  queuePending: (s: SyncSnapshot) => void;
  clearPending: () => void;
}

export const useSync = create<SyncState>((set) => ({
  idbOk: true,
  driveAvailable: false,
  signedIn: false,
  lastBackupAt: 0,
  driveFiles: [],
  pendingSnapshots: [],
  online: navigator.onLine,
  refresh: () => {
    set({
      idbOk: isIdbAvailable(),
      driveAvailable: driveSyncAvailable(),
      signedIn: isSignedIn(),
      lastBackupAt: lastBackupAt(),
      online: navigator.onLine,
    });
    if (isSignedIn()) {
      void listBackups().then((files) => set({ driveFiles: files }));
    }
  },
  setDriveFiles: (f) => set({ driveFiles: f }),
  queuePending: (s) => set((st) => ({ pendingSnapshots: [...st.pendingSnapshots, s] })),
  clearPending: () => set({ pendingSnapshots: [] }),
}));

if (typeof window !== 'undefined') {
  window.addEventListener('online', () => useSync.getState().refresh());
  window.addEventListener('offline', () => useSync.getState().refresh());
}