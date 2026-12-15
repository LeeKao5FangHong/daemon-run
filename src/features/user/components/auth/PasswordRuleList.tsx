import { CheckIcon } from '@/components/icons/CheckIcon';
import { CloseIcon } from '@/components/icons/CloseIcon';
import { checkPasswordRules, type PasswordRuleChecks } from '@/features/user/schemas';
import { zhTW } from '@/locales/zh-TW';

type PasswordRuleListProps = {
  password: string;
  confirmPassword: string;
};

const text = zhTW.auth.passwordRules;

const RULES: { key: keyof PasswordRuleChecks; label: string }[] = [
  { key: 'minLength', label: text.minLength },
  { key: 'letterAndDigit', label: text.letterAndDigit },
  { key: 'match', label: text.match },
];

type RuleState = 'pending' | 'met' | 'unmet';

const ICON_CLASS: Record<RuleState, string> = {
  pending: 'border-disabled-line bg-disabled-line text-surface',
  met: 'border-green-deep text-green-deep',
  unmet: 'border-error text-error',
};

// 密碼規則清單（FR-AUTH-05）：還沒輸入時三項都是灰色；開始輸入後逐項標示符合或未符合。
// 依設計稿 04_Register、28_Password_Invalid，也給設定新密碼頁使用
export function PasswordRuleList({ password, confirmPassword }: PasswordRuleListProps) {
  const checks = checkPasswordRules(password, confirmPassword);
  const hasInput = password !== '' || confirmPassword !== '';
  const hasUnmet = hasInput && RULES.some(({ key }) => !checks[key]);

  return (
    <div
      className={`w-full max-w-80 rounded-card border-2 bg-surface px-4 py-3 short:py-1.5 ${hasUnmet ? 'border-error' : 'border-primary'}`}
    >
      <p
        className={`mb-1 text-body font-bold short:mb-0 short:text-small ${hasUnmet ? 'text-error' : 'text-primary'}`}
      >
        {hasUnmet ? text.invalidTitle : text.title}
      </p>
      <ul className="flex flex-col gap-1 short:gap-0">
        {RULES.map(({ key, label }) => {
          const state: RuleState = !hasInput ? 'pending' : checks[key] ? 'met' : 'unmet';
          return (
            <li
              key={key}
              className={`flex items-center gap-2 text-body short:text-small ${state === 'pending' ? 'text-muted' : state === 'met' ? 'text-primary' : 'text-error'}`}
            >
              <span
                className={`inline-flex size-5 shrink-0 short:size-4 items-center justify-center rounded-full border-2 ${ICON_CLASS[state]}`}
              >
                {state === 'unmet' ? (
                  <CloseIcon className="size-3" />
                ) : (
                  <CheckIcon className="size-3" />
                )}
              </span>
              {label}
              {state !== 'pending' && (
                <span className="sr-only">{state === 'met' ? text.met : text.unmet}</span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
