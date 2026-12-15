import type { GeoFix } from '../geo/locationSource';
import type { RecordingMeta } from '../types';
import type { RecordingStore } from './recordingStore';

// 測試用，也在瀏覽器不能用 IndexedDB 時備用（重新整理會遺失）
export function memoryRecordingStore(): RecordingStore {
  const metas = new Map<string, RecordingMeta>();
  const chunks = new Map<string, Map<number, GeoFix[]>>();

  return {
    async save(meta) {
      metas.set(meta.id, structuredClone(meta));
    },
    async appendChunk(id, seq, points) {
      const list = chunks.get(id) ?? new Map<number, GeoFix[]>();
      list.set(seq, structuredClone(points));
      chunks.set(id, list);
    },
    async load(id) {
      const meta = metas.get(id);
      if (!meta) return null;
      const parts = [...(chunks.get(id) ?? new Map<number, GeoFix[]>()).entries()]
        .toSorted(([a], [b]) => a - b)
        .flatMap(([, points]) => points);
      return { meta: structuredClone(meta), points: structuredClone(parts) };
    },
    async list() {
      return [...metas.values()].map((meta) => structuredClone(meta));
    },
    async remove(id) {
      metas.delete(id);
      chunks.delete(id);
    },
  };
}
