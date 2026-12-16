import { useEffect, useState } from 'react';

type Pause = { from: number; to: number | null };

// 經過時間一律由時間戳推算（現在 − 開始 − 暫停總和），interval 只負責更新畫面，
// 分頁在背景被節流也不會漏算
export function useRecordTimer() {
  // 呼叫 start() 之前是 null：還沒開始計時
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [pauses, setPauses] = useState<Pause[]>([]);
  const [now, setNow] = useState(0);

  useEffect(() => {
    if (startedAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [startedAt]);

  const openPause = pauses.find((item) => item.to === null);
  const pausedMs = pauses.reduce(
    (sum, item) => (item.to === null ? sum : sum + item.to - item.from),
    0,
  );
  const elapsedMs = startedAt === null ? 0 : (openPause?.from ?? now) - startedAt - pausedMs;

  // 從手機暫存恢復 GPS 紀錄（NFR-REC-04）：沿用原本的開始時間與暫停時段
  const restore = (saved: {
    startedAt: number;
    pauses: { from: number; to: number }[];
    pausedAt: number | null;
  }) => {
    setNow(Date.now());
    setStartedAt(saved.startedAt);
    setPauses([
      ...saved.pauses,
      ...(saved.pausedAt === null ? [] : [{ from: saved.pausedAt, to: null }]),
    ]);
  };

  const start = () => {
    const at = Date.now();
    setNow(at);
    setStartedAt(at);
  };

  const pause = () => {
    const at = Date.now();
    setPauses((current) =>
      current.some((item) => item.to === null) ? current : [...current, { from: at, to: null }],
    );
  };
  const resume = () => {
    const at = Date.now();
    setNow(at);
    setPauses((current) => current.map((item) => (item.to === null ? { ...item, to: at } : item)));
  };

  // 測試用：把開始時間往前推，經過時間就多出這麼多
  const addTime = (ms: number) => setStartedAt((at) => (at === null ? null : at - ms));

  return {
    status: openPause ? ('paused' as const) : ('recording' as const),
    // 已結束的暫停時段與進行中暫停的開始時間（上傳與暫存用，FR-REC-17）
    pauses: pauses.flatMap((item) => (item.to === null ? [] : [{ from: item.from, to: item.to }])),
    pausedAt: openPause?.from ?? null,
    now,
    restore,
    elapsedSec: Math.max(0, Math.floor(elapsedMs / 1000)),
    startedAt,
    start,
    pause,
    resume,
    addTime,
  };
}
