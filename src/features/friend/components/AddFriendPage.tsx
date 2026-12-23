import { useEffect, useState } from 'react';

import { Button } from '@/components/Button';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { TextField } from '@/components/TextField';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import { INVITE_CODE_LENGTH, INVITE_VALID_MS, type Invite } from '@/types/api/friends';

import { FriendError } from '../errors';
import { useCreateInvite, useInvite, useRedeemInvite } from '../hooks/useFriends';
import { shareInvite } from '../shareInvite';

const text = zhTW.friend.add;

// 剩餘分鐘數，進位到整分鐘（剩 1 秒也顯示 1 分鐘）
const minutesLeft = (invite: Invite, now: number) =>
  Math.min(INVITE_VALID_MS / 60_000, Math.max(0, Math.ceil((invite.expiresAt - now) / 60_000)));

function redeemMessage(error: unknown): string {
  if (!(error instanceof FriendError)) return text.errors.failed;
  switch (error.code) {
    case 'self':
      return text.errors.self;
    case 'already_friend':
      return text.errors.alreadyFriend;
    case 'blocked_by_me':
      return text.errors.blockedByMe;
    case 'full':
      return text.errors.full;
    case 'invalid':
      return text.errors.invalid;
    default:
      return text.errors.failed;
  }
}

// 加好友（FR-FRND-01..06）：上面是自己的邀請碼與分享，下面輸入朋友的邀請碼
export function AddFriendPage() {
  const invite = useInvite();
  const create = useCreateInvite();
  const redeem = useRedeemInvite();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string>();
  const [now, setNow] = useState(Date.now);

  // 每 15 秒更新剩餘時間；過期後顯示「已過期」
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);

  const current = invite.data && invite.data.expiresAt > now ? invite.data : null;
  const hadInvite = invite.data !== undefined && invite.data !== null;

  function handleRedeem(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = code.trim();
    if (trimmed === '') {
      setError(text.errors.empty);
      return;
    }
    setError(undefined);
    redeem.mutate(trimmed, {
      onSuccess: (friend) => {
        showToast(text.added(friend.remark ?? friend.name));
        setCode('');
      },
      onError: (reason) => setError(redeemMessage(reason)),
    });
  }

  return (
    <SceneryPageFrame title={text.title} backFallback="/friends" isWide isCreamInDialog>
      <div className="flex flex-col gap-5">
        <section
          aria-label={text.myInvite}
          className="flex flex-col items-center gap-3 rounded-card bg-surface p-4 text-center"
        >
          <h2 className="text-button font-bold">{text.myInvite}</h2>
          <p className="text-small text-muted">{text.myInviteHint}</p>
          {current ? (
            <>
              <p
                aria-label={text.myInvite}
                className="rounded-card border-2 border-dashed border-primary px-5 py-2 font-mono text-2xl font-bold tracking-[0.3em]"
              >
                {current.code}
              </p>
              <p className="text-caption text-muted">
                {text.validFor}・{text.remaining(minutesLeft(current, now))}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  variant="primary"
                  size="pill"
                  onClick={() => void shareInvite(current.code)}
                >
                  {text.share}
                </Button>
                <Button
                  variant="white"
                  size="pill"
                  disabled={create.isPending}
                  onClick={() => create.mutate()}
                >
                  {text.recreate}
                </Button>
              </div>
              <p className="text-caption text-muted">{text.recreateHint}</p>
            </>
          ) : (
            <>
              {hadInvite && <p className="text-small text-muted">{text.expired}</p>}
              <Button
                variant="primary"
                size="l"
                disabled={create.isPending}
                onClick={() => create.mutate()}
              >
                {text.create}
              </Button>
            </>
          )}
        </section>
        <form
          onSubmit={handleRedeem}
          aria-label={text.enterTitle}
          className="flex flex-col gap-3 rounded-card bg-surface p-4"
        >
          <h2 className="text-center text-button font-bold">{text.enterTitle}</h2>
          <TextField
            label={text.enterLabel}
            value={code}
            placeholder={text.enterPlaceholder}
            maxLength={INVITE_CODE_LENGTH}
            autoCapitalize="characters"
            autoComplete="off"
            error={error}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
          />
          <Button type="submit" variant="primary" size="block" disabled={redeem.isPending}>
            {text.submit}
          </Button>
        </form>
      </div>
    </SceneryPageFrame>
  );
}
