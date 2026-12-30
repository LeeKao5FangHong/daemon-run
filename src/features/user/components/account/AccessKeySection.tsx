import { useId, useState } from 'react';

import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { Dialog } from '@/components/Dialog';
import { FieldError } from '@/components/FieldError';
import { AlertIcon } from '@/components/icons/AlertIcon';
import { CopyIcon } from '@/components/icons/CopyIcon';
import { TriangleDownIcon } from '@/components/icons/TriangleDownIcon';
import { SectionTitle } from '@/components/SectionTitle';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useAccessKeyLogs, useAccessKeys } from '@/features/user/hooks/useAccessKeys';
import { useUnits } from '@/features/user/hooks/useUnits';
import { ApiError } from '@/lib/apiError';
import { showToast } from '@/lib/toastStore';
import { zhTW } from '@/locales/zh-TW';
import {
  ACCESS_KEY_EXPIRY_DAYS,
  ACCESS_KEY_SCOPES,
  DEFAULT_ACCESS_KEY_EXPIRY_DAYS,
  MAX_ACCESS_KEYS,
  MAX_ACCESS_KEY_NAME_LENGTH,
  type AccessKey,
  type AccessKeyExpiryDays,
  type AccessKeyLog,
  type AccessKeyScope,
} from '@/types/api/accessKeys';
import { charCount } from '@/types/api/common';

import { ConfirmPasswordDialog } from './ConfirmPasswordDialog';

const text = zhTW.user.accessKeys;

const EXPIRY_OPTIONS = [
  ...ACCESS_KEY_EXPIRY_DAYS.map((days) => ({
    value: String(days),
    label: text.expiryOptions[String(days) as keyof typeof text.expiryOptions],
  })),
  { value: 'never', label: text.expiryOptions.never },
];

const isWrongPassword = (error: unknown) =>
  error instanceof ApiError && error.code === 'invalid_password';

const isLimitReached = (error: unknown) =>
  error instanceof ApiError && error.code === 'access_key_limit_reached';

// 個人存取金鑰（#247）：建立、列表、撤銷。明文只在建立後的視窗顯示一次，關掉就沒有了
export function AccessKeySection({ onError }: { onError: (message: string) => void }) {
  const headingId = useId();
  const { timezone } = useUnits();
  const { keys, isLoading, error, create, revoke } = useAccessKeys();
  const [name, setName] = useState('');
  const [expiry, setExpiry] = useState(String(DEFAULT_ACCESS_KEY_EXPIRY_DAYS));
  const [scopes, setScopes] = useState<AccessKeyScope[]>([...ACCESS_KEY_SCOPES]);
  const [nameError, setNameError] = useState<string>();
  const [scopesError, setScopesError] = useState<string>();
  const [isPasswordStep, setIsPasswordStep] = useState(false);
  const [passwordError, setPasswordError] = useState<string>();
  const [createdKey, setCreatedKey] = useState<string>();
  const [toRevoke, setToRevoke] = useState<AccessKey>();
  const [now] = useState(() => Date.now());

  const formatDate = (epochMs: number) =>
    new Intl.DateTimeFormat('zh-TW', { dateStyle: 'medium', timeZone: timezone }).format(epochMs);

  const formatDateTime = (epochMs: number) =>
    new Intl.DateTimeFormat('zh-TW', {
      dateStyle: 'short',
      timeStyle: 'medium',
      timeZone: timezone,
    }).format(epochMs);

  // 先檢查名稱，再要求輸入密碼；長期金鑰不會隨登出失效，建立前重新確認是本人
  const submit = () => {
    const trimmed = name.trim();
    if (!trimmed) return setNameError(text.nameRequired);
    if (charCount(trimmed) > MAX_ACCESS_KEY_NAME_LENGTH) {
      return setNameError(text.nameTooLong(MAX_ACCESS_KEY_NAME_LENGTH));
    }
    setNameError(undefined);
    if (scopes.length === 0) return setScopesError(text.scopesRequired);
    setScopesError(undefined);
    setPasswordError(undefined);
    setIsPasswordStep(true);
  };

  const closePasswordStep = () => {
    setIsPasswordStep(false);
    setPasswordError(undefined);
  };

  const createWithPassword = (password: string) => {
    setPasswordError(undefined);
    create.mutate(
      {
        name: name.trim(),
        expiresInDays: expiry === 'never' ? null : (Number(expiry) as AccessKeyExpiryDays),
        password,
        scopes,
      },
      {
        onSuccess: ({ key }) => {
          setCreatedKey(key);
          setName('');
          setExpiry(String(DEFAULT_ACCESS_KEY_EXPIRY_DAYS));
          setScopes([...ACCESS_KEY_SCOPES]);
          closePasswordStep();
        },
        onError: (createError) => {
          if (isWrongPassword(createError)) return setPasswordError(text.wrongPassword);
          closePasswordStep();
          onError(
            isLimitReached(createError) ? text.limitReached(MAX_ACCESS_KEYS) : text.createFailed,
          );
        },
      },
    );
  };

  const confirmRevoke = () => {
    if (!toRevoke) return;
    revoke.mutate(toRevoke.id, {
      onSuccess: () => showToast(text.revoked),
      onError: () => onError(text.revokeFailed),
      onSettled: () => setToRevoke(undefined),
    });
  };

  return (
    <section
      aria-labelledby={headingId}
      className="flex flex-col gap-3 border-t border-line pt-4 @xl:col-span-2"
    >
      <SectionTitle as="h3" id={headingId} isMobileOnly className="text-body font-bold">
        {text.title}
      </SectionTitle>
      <div className="flex flex-col gap-1 text-small text-muted">
        <p>{text.hint}</p>
        <p className="flex items-start gap-1 font-bold">
          <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {text.hintWarning}
        </p>
      </div>

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
        className="flex flex-col gap-3"
      >
        <TextField
          label={text.name}
          value={name}
          placeholder={text.namePlaceholder}
          autoComplete="off"
          onChange={(event) => setName(event.target.value)}
          error={nameError}
          className="max-w-none"
        />
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 font-bold">{text.scopes}</legend>
          {ACCESS_KEY_SCOPES.map((scope) => (
            <Checkbox
              key={scope}
              label={text.scopeOptions[scope]}
              checked={scopes.includes(scope)}
              onChange={(event) =>
                setScopes((current) =>
                  event.target.checked
                    ? ACCESS_KEY_SCOPES.filter((item) => item === scope || current.includes(item))
                    : current.filter((item) => item !== scope),
                )
              }
            />
          ))}
          {scopesError && <FieldError message={scopesError} />}
        </fieldset>
        <SelectField
          label={text.expiry}
          options={EXPIRY_OPTIONS}
          value={expiry}
          onChange={setExpiry}
          className="max-w-none"
        />
        {expiry === 'never' && (
          <p role="alert" className="text-small font-bold text-error">
            {text.neverExpiresWarning}
          </p>
        )}
        <Button type="submit" size="dialog" className="self-start">
          {text.create}
        </Button>
      </form>

      {isLoading ? null : error ? (
        <p role="alert" className="text-small text-error">
          {text.loadFailed}
        </p>
      ) : keys && keys.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {keys.map((key) => {
            const isExpired = key.expiresAt !== null && key.expiresAt <= now;
            return (
              <AccessKeyCard
                key={key.id}
                item={key}
                isExpired={isExpired}
                formatDate={formatDate}
                formatDateTime={formatDateTime}
                onRevoke={() => setToRevoke(key)}
              />
            );
          })}
        </ul>
      ) : (
        <p className="text-center text-small text-muted">{text.empty}</p>
      )}

      <ConfirmPasswordDialog
        isOpen={isPasswordStep}
        confirmLabel={text.create}
        onConfirm={createWithPassword}
        onClose={closePasswordStep}
        isSubmitting={create.isPending}
        error={passwordError}
      />
      <CreatedKeyDialog
        keyValue={createdKey}
        onClose={() => setCreatedKey(undefined)}
        onCopyFailed={() => onError(text.copyFailed)}
      />
      <Dialog
        isOpen={toRevoke !== undefined}
        tone="delete"
        title={text.revokeTitle}
        description={text.revokeDescription}
        onClose={() => setToRevoke(undefined)}
      >
        <Button size="dialog" variant="white" onClick={() => setToRevoke(undefined)}>
          {text.cancel}
        </Button>
        <Button size="dialog" variant="danger" disabled={revoke.isPending} onClick={confirmRevoke}>
          {text.confirmRevoke}
        </Button>
      </Dialog>
    </section>
  );
}

const resultLabel = (status: number) =>
  status >= 200 && status < 300
    ? text.logResult.ok
    : status === 401
      ? text.logResult.unauthorized
      : status === 403
        ? text.logResult.forbidden
        : status === 429
          ? text.logResult.rateLimited
          : text.logResult.failed;

// 一把金鑰的卡片（#247、#251）：撤銷鈕固定在「收合時」卡片內容的垂直中心，
// 展開的使用紀錄放在這一列下面，不影響撤銷鈕的位置
function AccessKeyCard({
  item: key,
  isExpired,
  formatDate,
  formatDateTime,
  onRevoke,
}: {
  item: AccessKey;
  isExpired: boolean;
  formatDate: (epochMs: number) => string;
  formatDateTime: (epochMs: number) => string;
  onRevoke: () => void;
}) {
  const panelId = useId();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <li className="flex flex-col gap-2 rounded-input border border-line p-3">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <span className="truncate font-bold">{key.name}</span>
            <span className="font-mono text-small text-muted">{key.prefix}…</span>
            <span className="text-small text-muted">
              {text.scopesOf(key.scopes.map((scope) => text.scopeLabels[scope]).join('、'))}
            </span>
            {/* 手機版三項各一行；電腦版維持同一行，用「·」隔開 */}
            <div className="flex flex-col text-small text-muted @xl:block">
              <span>{text.createdAt(formatDate(key.createdAt))}</span>
              <span aria-hidden="true" className="hidden @xl:inline">
                {' · '}
              </span>
              <span>
                {key.expiresAt === null
                  ? text.neverExpires
                  : isExpired
                    ? text.expired
                    : text.expiresAt(formatDate(key.expiresAt))}
              </span>
              <span aria-hidden="true" className="hidden @xl:inline">
                {' · '}
              </span>
              <span>
                {key.lastUsedAt === null
                  ? text.neverUsed
                  : text.lastUsedAt(formatDate(key.lastUsedAt))}
              </span>
            </div>
          </div>
          <button
            type="button"
            aria-expanded={isOpen}
            aria-controls={panelId}
            aria-label={text.logsToggleLabel(key.name)}
            onClick={() => setIsOpen((open) => !open)}
            className="focus-ring flex items-center gap-1 self-start text-small font-bold text-primary underline"
          >
            {isOpen ? text.logsHide : text.logsShow}
            {isOpen && <TriangleDownIcon aria-hidden="true" className="size-4" />}
          </button>
        </div>
        <Button
          variant="danger"
          size="pill"
          className="w-20! shrink-0 @xl:w-31!"
          aria-label={text.revokeLabel(key.name)}
          onClick={onRevoke}
        >
          {text.revoke}
        </Button>
      </div>
      <div id={panelId} hidden={!isOpen}>
        {isOpen && <AccessKeyLogs keyId={key.id} formatDateTime={formatDateTime} />}
      </div>
    </li>
  );
}

// 一把金鑰最近的呼叫：展開才讀；只有時間、方法與路徑、結果與遮蔽後的來源
function AccessKeyLogs({
  keyId,
  formatDateTime,
}: {
  keyId: string;
  formatDateTime: (epochMs: number) => string;
}) {
  const { logs, isLoading, error } = useAccessKeyLogs(keyId, true);

  return isLoading ? null : error ? (
    <p role="alert" className="text-small text-error">
      {text.logsFailed}
    </p>
  ) : (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-1 text-small text-muted">
        {/* 手機版這一句不換行：字級縮小到整句放得進卡片 */}
        <p className="text-[0.75rem] whitespace-nowrap @xl:text-small">{text.logsHint}</p>
        <p className="flex items-start gap-1 font-bold">
          <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          {text.logsWarning}
        </p>
      </div>
      {logs && logs.length > 0 ? (
        <ul className="flex flex-col text-small">
          {logs.map((log: AccessKeyLog, index) => (
            <li
              key={`${log.at}-${index}`}
              className="flex flex-col border-b border-line py-2 first:pt-0 last:border-b-0 last:pb-0 @xl:flex-row @xl:gap-2"
            >
              {/* 手機版日期與下一行（方法）之間空 8 px */}
              <span className="mb-2 text-muted @xl:mb-0 @xl:w-44 @xl:shrink-0">
                {formatDateTime(log.at)}
              </span>
              {/* 方法與路徑靠左、結果靠右，同一行 */}
              <span className="flex items-start justify-between gap-3 @xl:flex-1">
                <span className="min-w-0 font-mono break-all">
                  <b className="font-bold">{log.method}</b> {log.path}
                </span>
                <span
                  className={`shrink-0 whitespace-nowrap ${
                    log.status >= 400
                      ? 'font-bold text-error'
                      : log.status < 300
                        ? 'font-bold text-green-deep'
                        : ''
                  }`}
                >
                  {resultLabel(log.status)}（{log.status}）
                </span>
              </span>
              {/* 電腦版 IP 欄固定寬度並靠右，沒有 IP 的那筆結果也對齊 */}
              <span className="font-mono text-muted @xl:w-28 @xl:shrink-0 @xl:text-right">
                {log.ipHint}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-small text-muted">{text.logsEmpty}</p>
      )}
    </div>
  );
}

// 金鑰明文只在這裡出現，元件卸載就沒了
function CreatedKeyDialog({
  keyValue,
  onClose,
  onCopyFailed,
}: {
  keyValue: string | undefined;
  onClose: () => void;
  onCopyFailed: () => void;
}) {
  const inputId = useId();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(keyValue ?? '');
      showToast(text.copied);
    } catch {
      onCopyFailed();
    }
  };

  return (
    <Dialog
      isOpen={keyValue !== undefined}
      tone="success"
      title={text.createdTitle}
      description={
        <div className="flex flex-col gap-3 text-left">
          <div className="-mx-4 flex justify-center text-caption font-bold text-muted">
            <div className="flex flex-col gap-1">
              {text.createdDescription.split('\n').map((line) => (
                <p key={line} className="flex items-start gap-1 text-left">
                  <AlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                  {line}
                </p>
              ))}
            </div>
          </div>
          <div className="flex flex-col gap-1 text-small font-bold">
            <label htmlFor={inputId}>{text.keyLabel}</label>
            {/* 複製鈕放在輸入欄位最右邊 */}
            <div className="relative">
              <input
                id={inputId}
                readOnly
                value={keyValue ?? ''}
                onFocus={(event) => event.currentTarget.select()}
                className="focus-ring w-full rounded-input border-2 border-primary bg-surface p-2 pr-11 font-mono text-small font-normal"
              />
              <button
                type="button"
                aria-label={text.copy}
                onClick={() => void copy()}
                className="focus-ring press-bounce absolute top-1/2 right-1 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-primary"
              >
                <CopyIcon aria-hidden="true" className="size-5" />
              </button>
            </div>
          </div>
        </div>
      }
      widthClass="w-95"
      onClose={onClose}
    >
      <Button size="dialog" onClick={onClose}>
        {text.done}
      </Button>
    </Dialog>
  );
}
