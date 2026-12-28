import { useId, useState } from 'react';

import { Button } from '@/components/Button';
import { Checkbox } from '@/components/Checkbox';
import { Dialog } from '@/components/Dialog';
import { FieldError } from '@/components/FieldError';
import { AlertIcon } from '@/components/icons/AlertIcon';
import { SectionTitle } from '@/components/SectionTitle';
import { SelectField } from '@/components/SelectField';
import { TextField } from '@/components/TextField';
import { useAccessKeys } from '@/features/user/hooks/useAccessKeys';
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
        />
        {expiry === 'never' && (
          <p role="alert" className="text-small font-bold text-error">
            {text.neverExpiresWarning}
          </p>
        )}
        <Button type="submit" size="dialog" className="self-center">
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
              <li
                key={key.id}
                className="flex items-center justify-between gap-3 rounded-input border border-line p-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="truncate font-bold">{key.name}</span>
                  <span className="font-mono text-small text-muted">{key.prefix}…</span>
                  <span className="text-small text-muted">
                    {text.scopesOf(key.scopes.map((scope) => text.scopeLabels[scope]).join('、'))}
                  </span>
                  <span className="text-small text-muted">
                    {text.createdAt(formatDate(key.createdAt))}
                    {' · '}
                    {key.expiresAt === null
                      ? text.neverExpires
                      : isExpired
                        ? text.expired
                        : text.expiresAt(formatDate(key.expiresAt))}
                    {' · '}
                    {key.lastUsedAt === null
                      ? text.neverUsed
                      : text.lastUsedAt(formatDate(key.lastUsedAt))}
                  </span>
                </div>
                <Button
                  variant="danger"
                  size="pill"
                  aria-label={text.revokeLabel(key.name)}
                  onClick={() => setToRevoke(key)}
                >
                  {text.revoke}
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-small text-muted">{text.empty}</p>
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
          <p className="text-center">{text.createdDescription}</p>
          <label className="flex flex-col gap-1 text-small font-bold">
            {text.keyLabel}
            <input
              readOnly
              value={keyValue ?? ''}
              onFocus={(event) => event.currentTarget.select()}
              className="focus-ring rounded-input border-2 border-primary bg-surface p-2 font-mono text-small font-normal"
            />
          </label>
        </div>
      }
      widthClass="w-95"
      onClose={onClose}
    >
      <Button size="dialog" variant="white" onClick={copy}>
        {text.copy}
      </Button>
      <Button size="dialog" onClick={onClose}>
        {text.done}
      </Button>
    </Dialog>
  );
}
