// get_compute_context 取最新 ParamSet 的規則（29-kcal-effort-compute）。
// internal.param_sets 不在 API 開放的 schema，test:db 無法改它的 created_at，
// 所以這裡讀 migration 原始文字，檢查最後一次定義的函式只依 version 排序。
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

const migrationsDir = join(import.meta.dirname, '../../migrations');

/** 依檔名排序後，最後一個定義 get_compute_context 的 migration 中的函式本體 */
function latestDefinition(): { file: string; body: string } {
  const files = readdirSync(migrationsDir)
    .filter((name) => name.endsWith('.sql'))
    .toSorted();
  const marker = 'create or replace function public.get_compute_context';
  for (const file of files.toReversed()) {
    const sql = readFileSync(join(migrationsDir, file), 'utf8');
    const start = sql.lastIndexOf(marker);
    if (start < 0) continue;
    const end = sql.indexOf('$$;', start);
    return { file, body: sql.slice(start, end) };
  }
  throw new Error('找不到 get_compute_context 的定義');
}

describe('get_compute_context latest ParamSet', () => {
  it('orders param sets by version only, so an older version created later is not picked', () => {
    const { body } = latestDefinition();
    const latest = /latest as \(([\s\S]*?)\)\s*,/.exec(body);

    expect(latest, '找不到 latest CTE').not.toBeNull();
    expect(latest![1]).toMatch(/order by p\.version desc\s+limit 1/);
    expect(latest![1]).not.toMatch(/created_at/);
  });

  it('version strings sort in time order', () => {
    const versions = ['2026-12-10.1', '2026-12-03.1', '2026-12-10.2'];

    expect(versions.toSorted().toReversed()[0]).toBe('2026-12-10.2');
  });
});
