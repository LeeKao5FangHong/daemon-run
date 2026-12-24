import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';

import type { GeoFix } from '../geo/locationSource';
import type { RecordingMeta } from '../types';
import type { RecordingStore } from './recordingStore';

// App 的手機暫存（NFR-REC-04；#238「App 改存原生檔案，不使用 IndexedDB」：iOS 空間不足時
// WebView 的 IndexedDB 可能被清除）。存在 App 自己的資料夾（Directory.Data，其他 App 讀不到，
// 解除安裝才刪除）：recordings/<id>/meta.json，定位點每段一個檔 recordings/<id>/<段號>.json
const ROOT = 'recordings';
const META_FILE = 'meta.json';
const CHUNK_FILE = /^(\d+)\.json$/;
const directory = Directory.Data;
const encoding = Encoding.UTF8;

export type RecordingFilesystem = Pick<
  typeof Filesystem,
  'writeFile' | 'readFile' | 'readdir' | 'rmdir'
>;

const folder = (id: string) => `${ROOT}/${encodeURIComponent(id)}`;

export function filesystemRecordingStore(fs: RecordingFilesystem = Filesystem): RecordingStore {
  const write = async (path: string, value: unknown) => {
    await fs.writeFile({ path, data: JSON.stringify(value), directory, encoding, recursive: true });
  };

  // 檔案不存在或內容壞掉都當作沒有
  const read = async <T>(path: string): Promise<T | null> => {
    try {
      const { data } = await fs.readFile({ path, directory, encoding });
      return JSON.parse(typeof data === 'string' ? data : await data.text()) as T;
    } catch {
      return null;
    }
  };

  const names = async (path: string): Promise<string[]> => {
    try {
      return (await fs.readdir({ path, directory })).files.map((file) => file.name);
    } catch {
      return [];
    }
  };

  return {
    save: (meta) => write(`${folder(meta.id)}/${META_FILE}`, meta),
    appendChunk: (id, seq, points) => write(`${folder(id)}/${seq}.json`, points),
    async load(id) {
      const meta = await read<RecordingMeta>(`${folder(id)}/${META_FILE}`);
      if (!meta) return null;
      const seqs = (await names(folder(id)))
        .map((name) => CHUNK_FILE.exec(name)?.[1])
        .filter((seq) => seq !== undefined)
        .map(Number)
        .toSorted((a, b) => a - b);
      const chunks = await Promise.all(
        seqs.map((seq) => read<GeoFix[]>(`${folder(id)}/${seq}.json`)),
      );
      return { meta, points: chunks.flatMap((points) => points ?? []) };
    },
    async list() {
      const metas = await Promise.all(
        (await names(ROOT)).map((name) => read<RecordingMeta>(`${ROOT}/${name}/${META_FILE}`)),
      );
      return metas.filter((meta) => meta !== null);
    },
    async remove(id) {
      try {
        await fs.rmdir({ path: folder(id), directory, recursive: true });
      } catch {
        // 已經不存在
      }
    },
  };
}
