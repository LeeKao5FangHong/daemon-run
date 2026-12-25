import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { uidLink } from './uidText';

const text = zhTW.friend.add;

// 分享我的 UID：優先用系統分享；瀏覽器不支援或無法分享時複製到剪貼簿並提示（FR-FRND-06）
export async function shareUid(uid: string): Promise<'shared' | 'copied' | 'failed'> {
  const message = text.shareText(uid, uidLink(uid));
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: text.shareTitle, text: message });
      return 'shared';
    } catch (error) {
      // 使用者自己取消分享不算失敗，也不用再複製
      if (error instanceof DOMException && error.name === 'AbortError') return 'failed';
    }
  }
  try {
    await navigator.clipboard.writeText(message);
    showToast(text.copied);
    return 'copied';
  } catch {
    return 'failed';
  }
}
