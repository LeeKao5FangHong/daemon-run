import googleLogo from '@/assets/brand/google-g.svg';
import { startGoogleSignIn } from '@/features/user/googleSignIn';

type GoogleSignInButtonProps = {
  // 讀屏用的名稱：登入頁是「使用 Google 登入」，註冊頁是「使用 Google 註冊」
  label: string;
};

// 社群登入鈕（設計稿 03_Login）：只有 Google 圖示。登入與註冊走同一個後端流程（FR-AUTH-12），
// 這個 Google 信箱還沒有帳號時後端直接建立帳號
export function GoogleSignInButton({ label }: GoogleSignInButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={startGoogleSignIn}
      className="focus-ring press-bounce flex h-12 w-full max-w-68 cursor-pointer items-center justify-center rounded-full bg-surface shadow-chip enabled:hover:shadow-hover"
    >
      <img src={googleLogo} alt="" className="size-5" />
    </button>
  );
}
