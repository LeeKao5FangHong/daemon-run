// 結算畫面的時間格式：不到 1 小時 mm:ss，1 小時以上 h:mm:ss
const pad = (value: number) => String(value).padStart(2, '0');

export function formatDuration(totalSec: number): string {
  const hours = Math.floor(totalSec / 3600);
  const rest = `${pad(Math.floor(totalSec / 60) % 60)}:${pad(totalSec % 60)}`;
  return hours > 0 ? `${hours}:${rest}` : rest;
}
