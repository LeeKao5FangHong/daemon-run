// AccountSecurityEmail：密碼已變更、帳號待刪除（Penpot 27-04c1、27-04c3；FR-NOTI-06、FR-ACC-02）。
// 帳號安全通知不可關閉，所以不附退訂連結。設計稿的「裝置」欄位沒有可靠來源，只顯示時間。
import { formatDate, formatDateTime, renderEmail, type RenderedEmail } from './layout.ts';

interface Common {
  nickname: string;
  /** 事件發生的時間（epoch ms） */
  occurredAt: number;
  timeZone: string;
  /** 前端網址，例如 https://daemon-run.app */
  siteUrl: string;
}

export type AccountSecurityEmailInput =
  | (Common & { kind: 'password_changed' })
  | (Common & { kind: 'deletion_requested'; deletionScheduledAt: number });

const FOOTER = { text: '這是帳號安全通知，帳號安全通知無法取消訂閱。' };

export function accountSecurityEmail(input: AccountSecurityEmailInput): RenderedEmail {
  const at = formatDateTime(input.occurredAt, input.timeZone);
  if (input.kind === 'password_changed') {
    return renderEmail({
      subject: 'daemon run 密碼已變更',
      preview: `你的密碼已在 ${at} 變更。`,
      heading: '密碼已變更',
      blocks: [
        {
          paragraph: `${input.nickname} 你好：\n你的 daemon run 密碼已在 ${at} 變更，其他裝置都已登出。`,
        },
        { paragraph: '不是你本人？請立即重設密碼。' },
        { button: { label: '重設密碼', url: `${input.siteUrl}/forgot-password` } },
      ],
      footer: FOOTER,
    });
  }

  const deletionDate = formatDate(input.deletionScheduledAt, input.timeZone);
  return renderEmail({
    subject: `daemon run 帳號將於 ${deletionDate} 刪除`,
    preview: `你的帳號將於 ${deletionDate} 刪除，在那之前登入即可取消。`,
    heading: '帳號待刪除',
    blocks: [
      {
        paragraph: `${input.nickname} 你好：\n你在 ${at} 申請刪除 daemon run 帳號，帳號與所有紀錄將於 ${deletionDate} 永久刪除。`,
      },
      {
        paragraph: '在那之前登入並取消刪除，就能保留帳號。不是你本人？請登入後取消刪除並重設密碼。',
      },
      { button: { label: '登入並取消刪除', url: `${input.siteUrl}/login` } },
    ],
    footer: FOOTER,
  });
}
