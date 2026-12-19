import { zhTW } from '@/locales/zh-TW';

// 瀏覽器沒有安裝提示時的手動步驟；iPhone 與其他手機的按鈕位置不同
export function AddToHomeSteps() {
  const text = zhTW.auth.addToHome;
  const steps = /iPhone|iPad|iPod/.test(navigator.userAgent) ? text.iosSteps : text.otherSteps;

  return (
    <ol className="mt-2 list-inside list-decimal text-left text-small text-muted">
      {steps.map((step) => (
        <li key={step}>{step}</li>
      ))}
    </ol>
  );
}
