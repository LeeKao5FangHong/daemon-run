// 時區相關的顯示函式（FR-PROF-03、NFR-COM-10）。
// 時間一律存 UTC epoch 毫秒，只在顯示時依使用者的 IANA 時區換算。

/** 瀏覽器目前的 IANA 時區，例如 Asia/Taipei；個人資料沒有時區時用來預選 */
export function getBrowserTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/** 瀏覽器支援的全部 IANA 時區名稱，給時區選單使用 */
export function listTimeZones(): string[] {
  return Intl.supportedValuesOf('timeZone');
}

type DateTimeParts = {
  year: string;
  month: string;
  day: string;
  hour: string;
  minute: string;
};

function getDateTimeParts(epochMs: number, timeZone: string): DateTimeParts {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    // 用 h23，午夜顯示 00 而不是 24
    hourCycle: 'h23',
  });
  const parts: Record<string, string> = {};
  for (const { type, value } of formatter.formatToParts(epochMs)) {
    parts[type] = value;
  }
  return {
    year: parts.year ?? '',
    month: parts.month ?? '',
    day: parts.day ?? '',
    hour: parts.hour ?? '',
    minute: parts.minute ?? '',
  };
}

/** 使用者時區的當地日期，格式 YYYY-MM-DD（glossary.md localDate） */
export function toLocalDate(epochMs: number, timeZone: string): string {
  const { year, month, day } = getDateTimeParts(epochMs, timeZone);
  return `${year}-${month}-${day}`;
}

/** 使用者時區的當地日期與時間，格式 YYYY-MM-DD HH:mm */
export function formatDateTime(epochMs: number, timeZone: string): string {
  const { year, month, day, hour, minute } = getDateTimeParts(epochMs, timeZone);
  return `${year}-${month}-${day} ${hour}:${minute}`;
}
