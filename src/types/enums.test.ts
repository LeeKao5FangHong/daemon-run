import { describe, expect, it } from 'vitest';

import {
  activitySourceSchema,
  activityStatusSchema,
  activityTypeSchema,
  badgeCategorySchema,
  badgeGrantActionSchema,
  badgeStatusSchema,
  endReasonSchema,
  genderSchema,
  moodSchema,
  notificationChannelSchema,
  notificationTypeSchema,
  segmentStatusSchema,
  snapshotReasonSchema,
  unitSystemSchema,
} from './enums';

// 用 Vite 讀進 migration 原始文字，不連資料庫
const migrationFiles = import.meta.glob<string>('../../supabase/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const migrationsSql = Object.values(migrationFiles).join('\n');

/**
 * 找出 `<table> (... <column> text ... check (<column> in ('a', 'b')) ...)` 的值；
 * 之後的 migration 以 `add constraint <table>_<column>_check check (...)` 改過時，以最後一次為準
 */
function checkValues(table: string, column: string): string[] {
  const replaced = migrationsSql.lastIndexOf(`add constraint ${table}_${column}_check`);
  if (replaced >= 0) {
    const match = new RegExp(`check \\(${column} in \\(([^)]*)\\)\\)`).exec(
      migrationsSql.slice(replaced),
    );
    expect(match, `找不到 ${table}.${column} 改過的 check`).not.toBeNull();
    return [...match![1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  }
  const tableStart = migrationsSql.indexOf(`create table public.${table} (`);
  expect(tableStart, `找不到 public.${table}`).toBeGreaterThanOrEqual(0);
  const tableSql = migrationsSql.slice(tableStart, migrationsSql.indexOf('\n);', tableStart));
  const match = new RegExp(`check \\(${column} in \\(([^)]*)\\)\\)`).exec(tableSql);
  expect(match, `找不到 ${table}.${column} 的 check`).not.toBeNull();
  return [...match![1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

/** 找出 `add column <column> text check (<column> in ('a', 'b'))` 的值（以 alter table 新增的欄位） */
function addedColumnCheckValues(column: string): string[] {
  const match = new RegExp(`add column ${column} text check \\(${column} in \\(([^)]*)\\)\\)`).exec(
    migrationsSql,
  );
  expect(match, `找不到新增欄位 ${column} 的 check`).not.toBeNull();
  return [...match![1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

describe('enum schemas match the database check values', () => {
  it.each([
    ['activities', 'type', activityTypeSchema.options],
    ['profiles', 'default_activity_type', activityTypeSchema.options],
    ['activities', 'source', activitySourceSchema.options],
    ['activities', 'status', activityStatusSchema.options],
    ['activities', 'end_reason', endReasonSchema.options],
    ['profiles', 'unit_system', unitSystemSchema.options],
    ['effort_snapshots', 'reason', snapshotReasonSchema.options],
    ['segments', 'status', segmentStatusSchema.options],
    ['notifications', 'type', notificationTypeSchema.options],
    ['badges', 'category', badgeCategorySchema.options],
    ['badges', 'status', badgeStatusSchema.options],
    ['badge_grant_logs', 'action', badgeGrantActionSchema.options],
  ])('%s.%s', (table, column, options) => {
    expect([...options].toSorted()).toEqual(checkValues(table, column).toSorted());
  });

  it.each([
    ['gender', genderSchema.options],
    ['mood', moodSchema.options],
  ])('%s（alter table 新增）', (column, options) => {
    expect([...options].toSorted()).toEqual(addedColumnCheckValues(column).toSorted());
  });

  it('notifications.channels', () => {
    const match = /channels <@ array\[([^\]]*)\]/.exec(migrationsSql);
    expect(match).not.toBeNull();
    const values = [...match![1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
    expect([...notificationChannelSchema.options].toSorted()).toEqual(values.toSorted());
  });
});
