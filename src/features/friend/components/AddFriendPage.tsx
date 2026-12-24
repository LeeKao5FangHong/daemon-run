import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';

import appIcon from '@/assets/brand/app-icon.png';
import { Button } from '@/components/Button';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { CopyIcon } from '@/components/icons/CopyIcon';
import { PasteIcon } from '@/components/icons/PasteIcon';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { TextField } from '@/components/TextField';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import { INVITE_CODE_LENGTH, INVITE_VALID_MS, type Invite } from '@/types/api/friends';

import { FriendError } from '../errors';
import { useCloseInvite, useCreateInvite, useInvite, useRedeemInvite } from '../hooks/useFriends';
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
    case 'rate_limited':
      return text.errors.rateLimited;
    default:
      return text.errors.failed;
  }
}

// 加好友（FR-FRND-01..06）：上面是自己的邀請碼與分享，下面輸入朋友的邀請碼
export function AddFriendPage() {
  const navigate = useNavigate();
  const invite = useInvite();
  const create = useCreateInvite();
  const close = useCloseInvite();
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

  async function copyCode(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      showToast(text.copied);
    } catch {
      showToast(text.pasteFailed, 'error');
    }
  }

  // 從剪貼簿貼入：只留英數字、轉大寫、取前 8 碼
  async function pasteCode() {
    try {
      const pasted = await navigator.clipboard.readText();
      setCode(
        pasted
          .replace(/[^A-Za-z0-9]/g, '')
          .toUpperCase()
          .slice(0, INVITE_CODE_LENGTH),
      );
      setError(undefined);
    } catch {
      showToast(text.pasteFailed, 'error');
    }
  }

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
      // 失敗原因（無效或過期、自己的碼、已是好友、已封鎖、好友已滿…）只顯示在輸入框下面這一則提示
      onError: (reason) => setError(redeemMessage(reason)),
    });
  }

  return (
    <SceneryPageFrame
      title={text.title}
      backFallback="/friends"
      // 返回好友列表（電腦版視窗裡也有返回鍵）
      onBack={() => void navigate('/friends')}
      // 手機版標題列高度與右側讓位同「運動紀錄」，標題位置才會對齊
      hasMobileActions
      isCentered
      isCreamInDialog
    >
      <div className="flex flex-col gap-5">
        <section
          aria-label={text.myInvite}
          className="flex flex-col items-center gap-3 rounded-card bg-surface p-4 text-center"
        >
          {/* 專案 logo：在「我的邀請碼」標題上方，水平置中 */}
          <img src={appIcon} alt="" className="size-14 rounded-2xl" />
          <h2 className="text-button font-bold">{text.myInvite}</h2>
          <p className="text-small text-muted">{text.myInviteHint}</p>
          {current ? (
            <>
              {/* 複製鈕放在虛線框右側（不佔位置），邀請碼框維持置中 */}
              <div className="relative">
                <p
                  aria-label={text.myInvite}
                  className="flex h-14 items-center justify-center rounded-card border-2 border-dashed border-primary pr-5 pl-[calc(1.25rem+0.3em)] font-mono text-2xl leading-none font-bold tracking-[0.3em]"
                >
                  {current.code}
                </p>
                <button
                  type="button"
                  aria-label={text.copyCode}
                  onClick={() => void copyCode(current.code)}
                  className="focus-ring press-bounce absolute top-1/2 left-full ml-1 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-primary"
                >
                  <CopyIcon className="size-6" />
                </button>
              </div>
              <p className="text-small text-muted">
                {text.validFor}・
                <span className="font-bold text-error">
                  {text.remaining(minutesLeft(current, now))}
                </span>
                <br />
                <button
                  type="button"
                  disabled={close.isPending}
                  onClick={() =>
                    close.mutate(undefined, { onSuccess: () => showToast(text.inviteClosed) })
                  }
                  className="focus-ring mt-2 cursor-pointer font-bold text-primary underline underline-offset-2"
                >
                  {text.closeInvite}
                </button>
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
              <p className="text-small text-muted">{text.recreateHint}</p>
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
            endAdornment={
              <>
                {code !== '' && (
                  <button
                    type="button"
                    aria-label={text.clear}
                    onClick={() => {
                      setCode('');
                      setError(undefined);
                    }}
                    className="-mr-2 focus-ring flex size-11 cursor-pointer items-center justify-center rounded-full text-primary"
                  >
                    <CloseIcon className="size-7" />
                  </button>
                )}
                <button
                  type="button"
                  aria-label={text.paste}
                  onClick={() => void pasteCode()}
                  className="focus-ring flex size-11 cursor-pointer items-center justify-center rounded-full text-primary"
                >
                  <PasteIcon className="size-6" />
                </button>
              </>
            }
            onChange={(event) => setCode(event.target.value.toUpperCase())}
          />
          <Button
            type="submit"
            variant="primary"
            size="block"
            className="max-w-80"
            disabled={redeem.isPending}
          >
            {text.submit}
          </Button>
        </form>
      </div>
    </SceneryPageFrame>
  );
}
