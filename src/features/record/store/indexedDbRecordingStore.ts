import type { GeoFix } from '../geo/locationSource';
import type { RecordingMeta } from '../types';
import type { RecordingStore } from './recordingStore';

// 瀏覽器內建 IndexedDB，不加套件（NFR-REC-04）。recordings 存 meta，chunks 以 [id, seq] 存每 30 秒一段的定位點
const DB_NAME = 'daemon-run-recording';
const DB_VERSION = 1;
const RECORDINGS = 'recordings';
const CHUNKS = 'chunks';

type ChunkRow = { id: string; seq: number; points: GeoFix[] };

function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.addEventListener('success', () => resolve(req.result));
    req.addEventListener('error', () => reject(req.error));
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.addEventListener('complete', () => resolve());
    tx.addEventListener('error', () => reject(tx.error));
    tx.addEventListener('abort', () => reject(tx.error));
  });
}

function open(): Promise<IDBDatabase> {
  const req = indexedDB.open(DB_NAME, DB_VERSION);
  req.addEventListener('upgradeneeded', () => {
    const db = req.result;
    if (!db.objectStoreNames.contains(RECORDINGS))
      db.createObjectStore(RECORDINGS, { keyPath: 'id' });
    if (!db.objectStoreNames.contains(CHUNKS))
      db.createObjectStore(CHUNKS, { keyPath: ['id', 'seq'] });
  });
  return request(req);
}

// id 的所有段：[id, 最小值] 到 [id, 最大值]
const chunkRange = (id: string) => IDBKeyRange.bound([id, -Infinity], [id, Infinity]);

export function indexedDbRecordingStore(): RecordingStore {
  let dbPromise: Promise<IDBDatabase> | null = null;
  const db = () => (dbPromise ??= open());

  return {
    async save(meta) {
      const tx = (await db()).transaction(RECORDINGS, 'readwrite');
      tx.objectStore(RECORDINGS).put(meta);
      await done(tx);
    },
    async appendChunk(id, seq, points) {
      const tx = (await db()).transaction(CHUNKS, 'readwrite');
      const row: ChunkRow = { id, seq, points };
      tx.objectStore(CHUNKS).put(row);
      await done(tx);
    },
    async load(id) {
      const tx = (await db()).transaction([RECORDINGS, CHUNKS], 'readonly');
      const meta = await request<RecordingMeta | undefined>(tx.objectStore(RECORDINGS).get(id));
      if (!meta) return null;
      const rows = await request<ChunkRow[]>(tx.objectStore(CHUNKS).getAll(chunkRange(id)));
      return { meta, points: rows.toSorted((a, b) => a.seq - b.seq).flatMap((row) => row.points) };
    },
    async list() {
      const tx = (await db()).transaction(RECORDINGS, 'readonly');
      return request<RecordingMeta[]>(tx.objectStore(RECORDINGS).getAll());
    },
    async remove(id) {
      const tx = (await db()).transaction([RECORDINGS, CHUNKS], 'readwrite');
      tx.objectStore(RECORDINGS).delete(id);
      tx.objectStore(CHUNKS).delete(chunkRange(id));
      await done(tx);
    },
  };
}
