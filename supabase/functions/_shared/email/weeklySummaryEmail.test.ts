import { describe, expect, it } from 'vitest';

import { renderWeeklySummaryEmail } from './renderEmail.ts';
import {
  comparisonOf,
  weeklySummaryContent,
  type WeeklySummaryStats,
  type WeeklyTotals,
} from './weeklySummaryContent.ts';

const totals = (overrides: Partial<WeeklyTotals> = {}): WeeklyTotals => ({
  count: 3,
  distanceM: 13400,
  movingSec: 5300,
  runMovingSec: 3600,
  runDistanceM: 10000,
  ...overrides,
});

// 設計稿 27-04d 的例子：11/30–12/6 運動 4 次、18.6 公里、3.2 小時
const stats: WeeklySummaryStats = {
  weekStart: '2026-11-30',
  week: totals({
    count: 4,
    distanceM: 18600,
    movingSec: 11520,
    runMovingSec: 4350,
    runDistanceM: 12500,
  }),
  previous: totals(),
  records: [{ kind: 'longestDistance', value: 8200, localDate: '2026-12-05', activityType: 'run' }],
  streakWeeks: 4,
  weeklyGoal: 3,
};

describe('weeklySummaryContent（FR-NOTI-06、07）', () => {
  it('依設計稿列出期間、次數、距離、時間與亮點', () => {
    const content = weeklySummaryContent(stats, { nickname: '小明' });
    expect(content.heading).toBe('上週運動摘要');
    expect(content.range).toBe('11/30（一）– 12/6（日）');
    expect(content.intro).toEqual([
      '嗨，小明：',
      '上週你運動了 4 次，比前一週多走了 5.2 公里，跑步配速也快了 12 秒，做得很好！',
    ]);
    expect(content.stats).toEqual([
      { label: '運動次數', value: '4', unit: '次' },
      { label: '總距離', value: '18.6', unit: '公里' },
      { label: '運動時間', value: '3.2', unit: '小時' },
    ]);
    expect(content.highlights).toEqual([
      { tag: '新個人紀錄', tone: 'lime', text: '最長距離 8.2 公里（12/5 跑步）' },
      { tag: '連續運動', tone: 'sky', text: '已連續 4 週達成每週 3 天目標' },
    ]);
    expect(content.action).toEqual({ label: '查看完整趨勢', path: '/trends' });
    expect(content.inApp).toEqual({
      title: '上週運動摘要',
      body: '11/30–12/6 運動 4 次、18.6 公里、3.2 小時。比前一週多走了 5.2 公里，跑步配速也快了 12 秒！',
      link: '/trends',
    });
  });

  it('其他個人紀錄的寫法；連續只有 1 週時不列', () => {
    const content = weeklySummaryContent({
      ...stats,
      week: totals({ count: 1, movingSec: 1500 }),
      records: [
        { kind: 'longestDuration', value: 4800, localDate: '2026-12-01', activityType: 'walk' },
        { kind: 'largestAscent', value: 350.4, localDate: '2026-12-02', activityType: 'ride' },
        { kind: 'fastest5kRun', value: 1700, localDate: '2026-12-03', activityType: 'run' },
      ],
      streakWeeks: 1,
    });
    expect(content.highlights.map((h) => h.text)).toEqual([
      '最長時間 1 小時 20 分（12/1 健走）',
      '最大爬升 350 公尺（12/2 自行車）',
      '最快 5 公里 28:20（12/3 跑步）',
    ]);
    expect(content.stats[2]).toEqual({ label: '運動時間', value: '25', unit: '分鐘' });
  });

  it('沒有暱稱時問候只寫「嗨：」', () => {
    expect(weeklySummaryContent(stats).intro[0]).toBe('嗨：');
  });
});

describe('comparisonOf：只寫進步的部分', () => {
  it('距離少、配速慢時不寫', () => {
    expect(comparisonOf(totals({ distanceM: 9000, runMovingSec: 4000 }), totals())).toEqual([]);
  });

  it('只有配速進步', () => {
    expect(comparisonOf(totals({ runMovingSec: 3500 }), totals())).toEqual([
      '跑步配速比前一週快了 10 秒',
    ]);
  });

  it('距離多不到 0.1 公里不寫', () => {
    expect(comparisonOf(totals({ distanceM: 13499, runMovingSec: 3600 }), totals())).toEqual([]);
  });

  it('前一週沒運動時不比較', () => {
    expect(comparisonOf(totals(), totals({ count: 0, distanceM: 0, runDistanceM: 0 }))).toEqual([]);
  });

  it('其中一週沒有跑步時不比配速', () => {
    expect(comparisonOf(totals({ runDistanceM: 0, runMovingSec: 0 }), totals())).toEqual([]);
  });
});

describe('renderWeeklySummaryEmail', () => {
  it('附一鍵退訂與通知設定連結（FR-NOTI-06）', async () => {
    const { html, text } = await renderWeeklySummaryEmail({
      content: weeklySummaryContent(stats, { nickname: '小明' }),
      appUrl: 'https://app.example.com',
      unsubscribeUrl: 'https://app.example.com/unsubscribe?token=abc.def',
    });
    expect(html).toContain('lang="zh-Hant"');
    expect(html).toContain('href="https://app.example.com/unsubscribe?token=abc.def"');
    expect(html).toContain('href="https://app.example.com/notifications/settings"');
    expect(html).toContain('href="https://app.example.com/trends"');
    expect(text).toContain('取消訂閱每週摘要');
    expect(text).toContain('你會收到這封信，是因為你開啟了每週摘要的信箱通知。');
    expect(text).toContain('最長距離 8.2 公里（12/5 跑步）');
    expect(text).not.toContain('<');
  });
});
