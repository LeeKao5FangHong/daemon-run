// 時區換算：內部一律存 UTC，當地日期依紀錄時區計算（NFR-COM-10）

/** epoch 毫秒在指定 IANA 時區的當地日期（YYYY-MM-DD） */
export function localDateOf(epochMs: number, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(epochMs));
}
