import { Button } from '@/components/Button';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';

import { useNudge } from '../hooks/useFriends';

const text = zhTW.friend.nudge;

// 催運動（FR-FRND-19、21）：一天最多提醒同一位好友一次；對方今天已運動或關閉提醒時，畫面一樣顯示「已送出提醒」，不洩漏對方的狀態
export function NudgeButton({ friendId }: { friendId: string }) {
  const nudge = useNudge();

  function handleClick() {
    nudge.mutate(friendId, {
      onSuccess: (result) =>
        result === 'sent' ? showToast(text.sent) : showToast(text.alreadyNudged, 'error'),
      onError: () => showToast(text.failed, 'error'),
    });
  }

  return (
    <Button variant="secondary" size="pill" disabled={nudge.isPending} onClick={handleClick}>
      {text.button}
    </Button>
  );
}
