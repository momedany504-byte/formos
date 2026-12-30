// OPFS cache for large binary assets (anatomy_v1.glb). IndexedDB blob fallback when
// OPFS is unavailable (Safari private mode, older browsers). Revalidate by ETag/hash
// only when online; never block boot on cache misses.

const CACHE_DIR = 'formos-assets';
const IDB_FALLBACK_STORE = 'asset-blobs';

let opfsDir: FileSystemDirectoryHandle | null = null;
let opfsBroken = false;

export async function getOpfsDir(): Promise<FileSystemDirectoryHandle | null> {
  if (opfsBroken) return null;
  if (opfsDir) return opfsDir;
  try {
    const root = await navigator.storage.getDirectory();
    opfsDir = await root.getDirectoryHandle(CACHE_DIR, { create: true });
    return opfsDir;
  } catch {
    opfsBroken = true;
    return null;
  }
}

export function opfsSupported(): boolean {
  return !opfsBroken;
}

// Fallback blobs live in their own tiny database so formos-db's schema stays clean.
const ASSETS_DB = 'formos-assets-db';

function openAssetsDB(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(ASSETS_DB, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore(IDB_FALLBACK_STORE);
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbPut(key: string, blob: Blob): Promise<void> {
  const db = await openAssetsDB();
  if (!db) return;
  await new Promise<void>((resolve) => {
    const tx = db.transaction(IDB_FALLBACK_STORE, 'readwrite');
    tx.objectStore(IDB_FALLBACK_STORE).put(blob, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
    tx.onabort = () => resolve();
  });
  db.close();
}

async function idbGet(key: string): Promise<Blob | null> {
  const db = await openAssetsDB();
  if (!db) return null;
  const result = await new Promise<Blob | null>((resolve) => {
    const tx = db.transaction(IDB_FALLBACK_STORE, 'readonly');
    const req = tx.objectStore(IDB_FALLBACK_STORE).get(key);
    req.onsuccess = () => resolve((req.result as Blob) ?? null);
    req.onerror = () => resolve(null);
  });
  db.close();
  return result;
}

export async function cacheAsset(name: string, data: ArrayBuffer | Blob, etag?: string): Promise<void> {
  const blob = data instanceof Blob ? data : new Blob([data]);
  const dir = await getOpfsDir();
  if (dir) {
    try {
      const fh = await dir.getFileHandle(name, { create: true });
      const w = await fh.createWritable();
      await w.write(blob);
      await w.close();
      if (etag) {
        const mf = await dir.getFileHandle(`${name}.etag`, { create: true });
        const mw = await mf.createWritable();
        await mw.write(etag);
        await mw.close();
      }
      return;
    } catch {
      opfsBroken = true;
    }
  }
  await idbPut(name, blob);
}

export async function getCachedAsset(name: string): Promise<Blob | null> {
  const dir = await getOpfsDir();
  if (dir) {
    try {
      const fh = await dir.getFileHandle(name);
      return await fh.getFile();
    } catch {
      /* not cached */
    }
  }
  return idbGet(name);
}

export async function getCachedEtag(name: string): Promise<string | null> {
  const dir = await getOpfsDir();
  if (!dir) return null;
  try {
    const fh = await dir.getFileHandle(`${name}.etag`);
    const f = await fh.getFile();
    return await f.text();
  } catch {
    return null;
  }
}

/**
 * Fetch an asset with cache-first strategy. When online, revalidates with If-None-Match.
 * Returns the blob or null (callers fall back to the procedural anatomy model).
 */
export async function fetchAssetCached(url: string, name: string): Promise<Blob | null> {
  const cached = await getCachedAsset(name);
  const online = navigator.onLine;
  if (!online) return cached;
  try {
    const etag = await getCachedEtag(name);
    const headers: Record<string, string> = etag ? { 'If-None-Match': etag } : {};
    const res = await fetch(url, { headers });
    if (res.status === 304 && cached) return cached;
    if (!res.ok) return cached;
    const blob = await res.blob();
    await cacheAsset(name, blob, res.headers.get('ETag') ?? undefined);
    return blob;
  } catch {
    return cached;
  }
}