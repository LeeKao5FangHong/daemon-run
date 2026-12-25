// 帳號安全通知（#40；05-notification/notification.md「帳號安全通知」、FR-NOTI-10、FR-AUTH-10、FR-ACC-02）：
// 建立一則 App 內通知並寄信。不可關閉、不受勿擾時段與 24 小時上限影響（createNotification 已處理），不附退訂。
import type { SupabaseClient } from '@supabase/supabase-js';

import { renderAccountSecurityEmail } from './email/renderEmail.ts';
import {
  accountSecurityContent,
  type AccountSecurityDetails,
  type AccountSecurityKind,
} from './email/accountSecurityContent.ts';
import type { EmailSender } from './email/sender.ts';
import { createNotification } from './notify.ts';

/** 還沒有個人資料（例如註冊第二步之前）時用的時區 */
export const FALLBACK_TIME_ZONE = 'Asia/Taipei';

/** 通知左側的圖示：新裝置登入看裝置、密碼變更是編輯圖示，帳號待刪除用類型的預設圖示 */
function iconOf(kind: AccountSecurityKind, deviceKind: 'desktop' | 'mobile' | undefined) {
  if (kind === 'new_device') return { kind: 'device', device: deviceKind ?? 'desktop' };
  if (kind === 'password_changed') return { kind: 'password' };
  return undefined;
}

export interface AccountSecurityDeps {
  admin: SupabaseClient;
  email: EmailSender;
  /** 前端網址，信中按鈕連到這裡；沒設定時不放按鈕。不用請求的 Origin，避免信中出現被偽造的網址 */
  appUrl?: string;
}

export interface AccountSecurityEvent extends Omit<
  AccountSecurityDetails,
  'timeZone' | 'at' | 'nickname'
> {
  userId: string;
  /** 帳號的信箱；登入、改密碼、刪除帳號都需要已驗證的信箱，所以不另外檢查驗證狀態 */
  email: string;
  kind: AccountSecurityKind;
  /** 新裝置登入：這個裝置是電腦或手機，通知左側的圖示用 */
  deviceKind?: 'desktop' | 'mobile';
  at?: number;
}

/** 信中的問候用暱稱、時間用使用者時區；還沒有個人資料時沒有暱稱、用台北時間 */
async function profileOf(
  admin: SupabaseClient,
  userId: string,
): Promise<{ timeZone: string; nickname?: string }> {
  const { data, error } = await admin
    .from('profiles')
    .select('timezone, nickname')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return {
    timeZone: (data?.timezone as string | undefined) ?? FALLBACK_TIME_ZONE,
    nickname: (data?.nickname as string | undefined) ?? undefined,
  };
}

/**
 * 原本的操作（改密碼、申請刪除、登入）此時已經完成，所以任何一步失敗都只記錄、不往外丟，
 * 否則使用者會以為操作沒有成功。
 */
export async function notifyAccountSecurity(
  deps: AccountSecurityDeps,
  { userId, email, kind, deviceKind, at = Date.now(), ...details }: AccountSecurityEvent,
): Promise<void> {
  let profile: { timeZone: string; nickname?: string } = { timeZone: FALLBACK_TIME_ZONE };
  try {
    profile = await profileOf(deps.admin, userId);
  } catch (error) {
    console.error('account security profile lookup failed', kind, error);
  }
  const content = accountSecurityContent(kind, { ...details, ...profile, at });

  try {
    await createNotification(deps.admin, {
      userId,
      type: 'account_security',
      title: content.inApp.title,
      body: content.inApp.body,
      link: content.inApp.link,
      payload: { icon: iconOf(kind, deviceKind) },
    });
  } catch (error) {
    console.error('account security notification failed', kind, error);
  }

  try {
    const { html, text } = await renderAccountSecurityEmail({ content, appUrl: deps.appUrl });
    await deps.email.send({
      to: email,
      subject: content.subject,
      html,
      text,
      tag: `account_security.${kind}`,
    });
  } catch (error) {
    console.error('account security email failed', kind, error);
  }
}
