// 通知信的寄送（#40；05-notification/notification.md FR-NOTI-06、NFR-NOTI-03）。
// Supabase Auth 的驗證信與忘記密碼驗證碼仍由 Auth 經 SMTP 寄出（api/deps.ts 的 AuthMail），不經過這裡。

/** 寄件人：沿用 #111 在 Resend 驗證的網域 */
export const EMAIL_FROM = 'daemon run <noreply@daemon-run.app>';

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** 記錄用的信件種類，例如 account_security.password_changed；不含個資 */
  tag: string;
}

export interface EmailSender {
  /** 寄出失敗時丟錯；呼叫端決定要不要讓原本的操作失敗 */
  send(email: OutgoingEmail): Promise<void>;
}

/** 呼叫 Resend API 寄信 */
export function resendSender(apiKey: string, fetchImpl: typeof fetch = fetch): EmailSender {
  return {
    async send({ to, subject, html, text }) {
      const response = await fetchImpl(RESEND_ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: EMAIL_FROM, to: [to], subject, html, text }),
      });
      if (!response.ok) {
        // 回應內容可能帶收件地址，只回報狀態碼
        throw new Error(`Resend responded ${response.status}`);
      }
    },
  };
}

/** 沒有 RESEND_API_KEY 時（本機 supabase start）：不寄出，只記錄信件種類 */
export const logOnlySender: EmailSender = {
  async send({ tag }) {
    console.warn(`email not sent (RESEND_API_KEY is not set): ${tag}`);
  },
};

export function createEmailSender(env: { get(name: string): string | undefined }): EmailSender {
  const apiKey = env.get('RESEND_API_KEY');
  return apiKey ? resendSender(apiKey) : logOnlySender;
}
