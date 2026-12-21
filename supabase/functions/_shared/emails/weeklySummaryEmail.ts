// WeeklySummaryEmail（Penpot 27-04d；FR-NOTI-06、notification.md「每週摘要」）。
// 運動量以熱量表示，不顯示距離與努力值；附趨勢頁連結與一次性退訂連結。
import { renderEmail, type RenderedEmail } from './layout.ts';
import { weeklySummaryLines, type WeeklySummaryData } from '../weeklySummaryText.ts';

export interface WeeklySummaryEmailInput extends WeeklySummaryData {
  nickname: string;
  siteUrl: string;
  unsubscribeUrl: string;
}

export function weeklySummaryEmail(input: WeeklySummaryEmailInput): RenderedEmail {
  const lines = weeklySummaryLines(input);
  return renderEmail({
    subject: `daemon run 每週摘要：${lines.range}`,
    preview: lines.headline,
    heading: `上週（${lines.range}）的運動摘要`,
    blocks: [
      { paragraph: `${input.nickname} 你好：\n${lines.headline}` },
      ...lines.details.map((paragraph) => ({ paragraph })),
      { button: { label: '查看完整趨勢', url: `${input.siteUrl}/trends` } },
    ],
    footer: {
      text: '不想再收到每週摘要信？',
      link: { label: '取消訂閱每週摘要', url: input.unsubscribeUrl },
    },
  });
}
