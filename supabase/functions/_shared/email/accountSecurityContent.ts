// 帳號安全通知的文字（#40；05-notification/notification.md「帳號安全通知」、FR-NOTI-10）。
// 信件文字照 Penpot「#27 通知」27-04c1／c2／c3（D04c1／c2／c3）。App 內通知與通知信共用，
// Edge Function 不載入前端的 src/locales，所以文字放在這裡。

export type AccountSecurityKind =
  | 'new_device'
  | 'password_changed'
  | 'deletion_requested'
  | 'access_key_created'
  | 'access_key_revoked'
  | 'access_key_expiring';

export interface AccountSecurityDetails {
  /** 事件發生的時間（epoch ms） */
  at: number;
  /** 使用者時區，例如 Asia/Taipei（NFR-COM-10） */
  timeZone: string;
  /** 暱稱；還沒有個人資料時為 undefined */
  nickname?: string;
  /** 新裝置登入、密碼變更：操作的裝置，例如 Windows・Chrome */
  deviceLabel?: string;
  /** deletion_requested：預定刪除的時間（epoch ms） */
  deletionScheduledAt?: number;
  /** access_key_created、access_key_revoked、access_key_expiring：金鑰名稱（#247、#252） */
  keyName?: string;
  /** access_key_created、access_key_expiring：到期時間（epoch ms）；null 表示不過期 */
  keyExpiresAt?: number | null;
}

export interface AccountSecurityContent {
  subject: string;
  /** 信箱列表的預覽文字 */
  preview: string;
  heading: string;
  /** 問候與說明，每個元素一行 */
  intro: string[];
  /** 框起來的資訊：變更資訊、登入資訊，或待刪除的「改變心意了嗎？」 */
  box: { title: string; lines: string[] };
  /** 框下方的一句話，例如「如果是你本人操作，不需要做任何事。」 */
  reassurance?: string;
  /** 「不是你本人？」 */
  warning: { title: string; text: string };
  /** 信中按鈕：文字與前端路徑；placement 決定放在資訊框後面或「不是你本人？」後面 */
  action: { label: string; path: string; placement: 'afterBox' | 'afterWarning' };
  /** App 內通知 */
  inApp: { title: string; body: string; link: string | null };
}

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function partsOf(at: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(at);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(part('weekday'));
  return {
    year: part('year'),
    month: Number(part('month')),
    day: Number(part('day')),
    weekday: WEEKDAYS[weekday] ?? '',
    time: `${part('hour')}:${part('minute')}`,
  };
}

const pad = (value: number) => String(value).padStart(2, '0');

/** 2026/12/06（六）14:32（依使用者時區，24 小時制） */
export function formatDateTime(at: number, timeZone: string): string {
  const { year, month, day, weekday, time } = partsOf(at, timeZone);
  return `${year}/${pad(month)}/${pad(day)}（${weekday}）${time}`;
}

/** 2027/1/5 */
export function formatDate(at: number, timeZone: string): string {
  const { year, month, day } = partsOf(at, timeZone);
  return `${year}/${month}/${day}`;
}

const SECURITY_ACTION = { label: '重設密碼', path: '/forgot-password' } as const;
const NOT_YOU = { title: '不是你本人？', text: '請立即重設密碼，保護你的帳號安全。' } as const;

export function accountSecurityContent(
  kind: AccountSecurityKind,
  {
    at,
    timeZone,
    nickname,
    deviceLabel,
    deletionScheduledAt,
    keyName,
    keyExpiresAt,
  }: AccountSecurityDetails,
): AccountSecurityContent {
  const greeting = nickname ? `嗨，${nickname}：` : '嗨：';
  const time = formatDateTime(at, timeZone);
  const device = deviceLabel ?? '未知的裝置';
  switch (kind) {
    case 'new_device':
      return {
        subject: '你的 daemon run 帳號在新裝置登入',
        preview: `${time} 在 ${device} 登入。如果不是你，請立即重設密碼。`,
        heading: '你的帳號在新裝置登入',
        intro: [greeting, '你的 daemon run 帳號剛剛在一台新裝置上登入。'],
        box: { title: '登入資訊', lines: [`時間：${time}`, `裝置：${device}`] },
        reassurance: '如果是你本人登入，不需要做任何事。',
        warning: NOT_YOU,
        action: { ...SECURITY_ACTION, placement: 'afterWarning' },
        inApp: {
          title: '新裝置登入',
          body: `你的帳號在 ${time} 於 ${device} 登入。如果不是你，請立即修改密碼。`,
          link: '/profile',
        },
      };
    case 'password_changed':
      return {
        subject: '你的 daemon run 密碼已變更',
        preview: `密碼已在 ${time} 變更。如果不是你，請立即重設密碼。`,
        heading: '你的密碼已變更',
        intro: [greeting, '你的 daemon run 帳號密碼剛剛變更了。'],
        box: { title: '變更資訊', lines: [`時間：${time}`, `裝置：${device}`] },
        reassurance: '如果是你本人操作，不需要做任何事。',
        warning: NOT_YOU,
        action: { ...SECURITY_ACTION, placement: 'afterWarning' },
        inApp: {
          title: '密碼已變更',
          body: `你的密碼已在 ${time} 於 ${device} 變更，其他裝置都已登出。`,
          link: null,
        },
      };
    case 'access_key_created': {
      const expiry =
        keyExpiresAt === null || keyExpiresAt === undefined
          ? '不過期'
          : formatDate(keyExpiresAt, timeZone);
      const name = keyName ?? '未命名';
      return {
        subject: '你的 daemon run 帳號建立了新的個人存取金鑰',
        preview: `${time} 建立了金鑰「${name}」。如果不是你，請立即撤銷並重設密碼。`,
        heading: '你建立了新的個人存取金鑰',
        intro: [
          greeting,
          '你的 daemon run 帳號剛剛建立了一把個人存取金鑰，可以唯讀查詢你的運動紀錄。',
        ],
        box: {
          title: '金鑰資訊',
          lines: [`名稱：${name}`, `有效期限：${expiry}`, `時間：${time}`, `裝置：${device}`],
        },
        reassurance: '如果是你本人建立，不需要做任何事。',
        warning: {
          title: '不是你本人？',
          text: '請立即登入，到設定撤銷這把金鑰，並重設密碼。',
        },
        action: { label: '登入並撤銷金鑰', path: '/login', placement: 'afterWarning' },
        inApp: {
          title: '建立了個人存取金鑰',
          body: `你在 ${time} 於 ${device} 建立了金鑰「${name}」（有效期限：${expiry}）。如果不是你，請立即撤銷。`,
          link: '/profile',
        },
      };
    }
    case 'access_key_revoked': {
      const name = keyName ?? '未命名';
      return {
        subject: '你的 daemon run 帳號撤銷了個人存取金鑰',
        preview: `${time} 撤銷了金鑰「${name}」。如果不是你，請立即重設密碼。`,
        heading: '你撤銷了個人存取金鑰',
        intro: [
          greeting,
          '你的 daemon run 帳號剛剛撤銷了一把個人存取金鑰，使用它的工具已經無法再讀取資料。',
        ],
        box: { title: '金鑰資訊', lines: [`名稱：${name}`, `時間：${time}`, `裝置：${device}`] },
        reassurance: '如果是你本人撤銷，不需要做任何事。',
        warning: NOT_YOU,
        action: { ...SECURITY_ACTION, placement: 'afterWarning' },
        inApp: {
          title: '撤銷了個人存取金鑰',
          body: `你在 ${time} 於 ${device} 撤銷了金鑰「${name}」。如果不是你，請立即修改密碼。`,
          link: '/profile',
        },
      };
    }
    case 'access_key_expiring': {
      // 只發 App 內通知（#252），信件欄位是為了讓所有種類共用同一個型別，不會被寄出
      const expiry =
        keyExpiresAt === null || keyExpiresAt === undefined
          ? '不過期'
          : formatDate(keyExpiresAt, timeZone);
      const name = keyName ?? '未命名';
      return {
        subject: `你的個人存取金鑰「${name}」即將到期`,
        preview: `金鑰「${name}」將於 ${expiry} 到期。`,
        heading: '你的個人存取金鑰即將到期',
        intro: [greeting, `你的金鑰「${name}」將於 ${expiry} 到期。`],
        box: { title: '金鑰資訊', lines: [`名稱：${name}`, `到期日：${expiry}`] },
        warning: NOT_YOU,
        action: { label: '登入並重新建立', path: '/login', placement: 'afterBox' },
        inApp: {
          title: '個人存取金鑰即將到期',
          body: `金鑰「${name}」將於 ${expiry} 到期，之後使用它的工具會失效。需要的話請到設定重新建立。`,
          link: '/profile',
        },
      };
    }
    case 'deletion_requested': {
      const date = formatDate(deletionScheduledAt ?? at, timeZone);
      return {
        subject: `你的 daemon run 帳號將於 ${date} 刪除`,
        preview: `在 ${date} 前登入並按「取消刪除」，帳號就會恢復。`,
        heading: `你的帳號將於 ${date} 刪除`,
        intro: [
          greeting,
          '我們已收到你刪除帳號的申請。',
          '30 天後帳號會永久刪除，所有紀錄、軌跡與徽章都無法復原。',
        ],
        box: {
          title: '改變心意了嗎？',
          lines: [`在 ${date} 前登入並按「取消刪除」，帳號就會恢復，所有紀錄照常保留。`],
        },
        warning: { title: '不是你本人申請？', text: '請立即登入取消刪除，並重設密碼。' },
        action: { label: '登入並取消刪除', path: '/login', placement: 'afterBox' },
        inApp: {
          title: `帳號將於 ${date} 刪除`,
          body: `在 ${date} 前到設定按「取消刪除」，帳號就會恢復，所有紀錄照常保留。`,
          link: '/profile',
        },
      };
    }
  }
}
