import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';

import appIcon from '@/assets/brand/app-icon.png';
import { Button } from '@/components/Button';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { CopyIcon } from '@/components/icons/CopyIcon';
import { PasteIcon } from '@/components/icons/PasteIcon';
import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { TextField } from '@/components/TextField';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import type { UidLookup } from '@/types/api/friends';

import { FriendError } from '../errors';
import { useFriendUid, useLookupUid, useSendRequest } from '../hooks/useFriends';
import { shareUid } from '../shareUid';
import { normalizeUidInput } from '../uidText';
import { AddFriendConfirm } from './AddFriendConfirm';
import { MyQrDialog } from './MyQrDialog';
import { QrScannerDialog } from './QrScannerDialog';

const text = zhTW.friend.add;

function errorMessage(error: unknown): string {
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

// 加好友：上面是自己的 UID 與分享，下面輸入朋友的 UID（可直接貼上整段分享文字，自動取出 UID）；
// 搜尋後先看到對方的頭像與暱稱，確認後送出邀請，對方同意才成為好友
export function AddFriendPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const myUid = useFriendUid();
  const lookup = useLookupUid();
  const send = useSendRequest();
  const [uid, setUid] = useState(() => normalizeUidInput(params.get('uid') ?? ''));
  const [error, setError] = useState<string>();
  const [found, setFound] = useState<UidLookup>();
  const [isScanning, setIsScanning] = useState(false);
  const [isQrOpen, setIsQrOpen] = useState(false);

  async function copyUid(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      showToast(text.copied);
    } catch {
      showToast(text.pasteFailed, 'error');
    }
  }

  function search(value: string) {
    if (value.trim() === '') {
      setError(text.errors.empty);
      return;
    }
    setError(undefined);
    lookup.mutate(value, {
      onSuccess: setFound,
      // 失敗原因（無效、自己、已封鎖…）只顯示在輸入框下面這一則提示
      onError: (reason) => setError(errorMessage(reason)),
    });
  }

  // 從連結或 QR code 進來（?uid=XXXXXXXX）：UID 一開始就帶入，並直接搜尋，只做一次
  const hasHandledLink = useRef(false);
  useEffect(() => {
    if (hasHandledLink.current || uid === '') return;
    hasHandledLink.current = true;
    setParams({}, { replace: true });
    lookup.mutate(uid, {
      onSuccess: setFound,
      onError: (reason) => setError(errorMessage(reason)),
    });
    // 只在第一次顯示時處理連結帶來的 UID
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 從剪貼簿貼入：認得出 UID（整段分享文字、連結）就取出那一段
  async function pasteUid() {
    try {
      setUid(normalizeUidInput(await navigator.clipboard.readText()));
      setError(undefined);
    } catch {
      showToast(text.pasteFailed, 'error');
    }
  }

  function confirm() {
    if (!found) return;
    send.mutate(uid, {
      onSuccess: (result) => {
        showToast(
          result === 'friends'
            ? text.added(found.preview.name)
            : text.requested(found.preview.name),
        );
        setFound(undefined);
        setUid('');
      },
      onError: (reason) => {
        setFound(undefined);
        setError(errorMessage(reason));
      },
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
          aria-label={text.myUid}
          className="flex flex-col items-center gap-3 rounded-card bg-surface p-4 text-center"
        >
          {/* 專案 logo：在「我的 UID」標題上方，水平置中 */}
          <img src={appIcon} alt="" className="size-14 rounded-2xl" />
          <h2 className="text-button font-bold">{text.myUid}</h2>
          <p className="text-small text-muted">{text.myUidHint}</p>
          {myUid.isPending && (
            <output className="flex flex-col items-center gap-2 py-4">
              <span
                aria-hidden="true"
                className="size-10 animate-spin rounded-full border-4 border-primary/30 border-t-primary motion-reduce:animate-none"
              />
              <span className="text-small text-muted">{text.uidLoading}</span>
            </output>
          )}
          {myUid.isError && (
            <>
              <p role="alert" className="text-small text-error">
                {text.uidLoadFailed}
              </p>
              <Button variant="white" size="pill" onClick={() => void myUid.refetch()}>
                {text.uidRetry}
              </Button>
            </>
          )}
          {myUid.data && (
            <>
              {/* 複製鈕放在虛線框右側（不佔位置），UID 框維持置中 */}
              <div className="relative">
                <p
                  aria-label={text.uidLabel}
                  className="flex h-14 items-center justify-center rounded-card border-2 border-dashed border-primary pr-5 pl-[calc(1.25rem+0.3em)] font-mono text-2xl leading-none font-bold tracking-[0.3em]"
                >
                  {myUid.data}
                </p>
                <button
                  type="button"
                  aria-label={text.copyUid}
                  onClick={() => void copyUid(myUid.data)}
                  className="focus-ring press-bounce absolute top-1/2 left-full ml-1 flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-primary"
                >
                  <CopyIcon className="size-6" />
                </button>
              </div>
              <div className="flex flex-col items-center gap-2">
                <Button
                  variant="primary"
                  size="pill"
                  className="w-auto! px-5"
                  onClick={() => void shareUid(myUid.data)}
                >
                  {text.share}
                </Button>
                <Button
                  variant="white"
                  size="pill"
                  className="w-auto! px-5"
                  onClick={() => setIsQrOpen(true)}
                >
                  {text.viewQr}
                </Button>
              </div>
            </>
          )}
        </section>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            search(uid);
          }}
          aria-label={text.enterTitle}
          className="flex flex-col gap-3 rounded-card bg-surface p-4"
        >
          <h2 className="text-center text-button font-bold">{text.enterTitle}</h2>
          <TextField
            label={text.enterLabel}
            hideLabel
            className="self-center"
            placeholder={text.enterLabel}
            value={uid}
            inputMode="numeric"
            autoComplete="off"
            error={error}
            endAdornment={
              <>
                {uid !== '' && (
                  <button
                    type="button"
                    aria-label={text.clear}
                    onClick={() => {
                      setUid('');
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
                  onClick={() => void pasteUid()}
                  className="focus-ring flex size-11 cursor-pointer items-center justify-center rounded-full text-primary"
                >
                  <PasteIcon className="size-6" />
                </button>
              </>
            }
            // 輸入或貼上整段分享文字時，自動取出 UID 那一段
            onChange={(event) => {
              setUid(normalizeUidInput(event.target.value));
              setError(undefined);
            }}
          />
          <p className="max-w-80 self-center text-center text-small text-muted">{text.enterHint}</p>
          <Button
            type="submit"
            variant="primary"
            size="block"
            className="max-w-80"
            disabled={lookup.isPending}
          >
            {text.submit}
          </Button>
          <Button
            type="button"
            variant="white"
            size="block"
            className="max-w-80"
            onClick={() => setIsScanning(true)}
          >
            {text.scan}
          </Button>
        </form>
      </div>
      {isQrOpen && myUid.data && <MyQrDialog uid={myUid.data} onClose={() => setIsQrOpen(false)} />}
      {isScanning && (
        <QrScannerDialog
          onClose={() => setIsScanning(false)}
          onScanned={(scanned) => {
            setIsScanning(false);
            setUid(scanned);
            search(scanned);
          }}
        />
      )}
      {found && (
        <AddFriendConfirm
          found={found}
          isPending={send.isPending}
          onConfirm={confirm}
          onClose={() => setFound(undefined)}
        />
      )}
    </SceneryPageFrame>
  );
}
