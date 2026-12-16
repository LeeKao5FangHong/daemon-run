import { zhTW } from '@/locales/zh-TW';

type RegisterStepperProps = {
  currentStep: 1 | 2;
};

const STEPS = zhTW.auth.stepper.steps;

// 註冊兩步驟的進度：第一步帳號資料，第二步建立角色（FR-AUTH-02）
export function RegisterStepper({ currentStep }: RegisterStepperProps) {
  return (
    <nav aria-label={zhTW.auth.stepper.label} className="w-full">
      <p className="sr-only">{zhTW.auth.stepper.progress(currentStep, STEPS.length)}</p>
      <ol className="flex items-center gap-2">
        {STEPS.map((step, index) => {
          const stepNumber = index + 1;
          const isCurrent = stepNumber === currentStep;
          const isDone = stepNumber < currentStep;
          return (
            <li
              key={step}
              aria-current={isCurrent ? 'step' : undefined}
              className="flex flex-1 flex-col items-center gap-1 text-small"
            >
              <span
                aria-hidden="true"
                className={`flex size-[min(2rem,calc(1.75rem+var(--squeeze)*0.0167))] items-center justify-center rounded-full border-2 border-primary font-bold ${isCurrent || isDone ? 'bg-lime' : 'bg-surface'}`}
              >
                {stepNumber}
              </span>
              <span className={isCurrent ? 'font-bold' : 'text-muted'}>{step}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
