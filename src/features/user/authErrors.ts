// 註冊、忘記密碼、條款同意共用：把沒有特別處理的錯誤轉成一般用語，不顯示錯誤碼（NFR-COM-08）
import { ApiError } from '@/lib/apiError';
import { zhTW } from '@/locales/zh-TW';

export function generalAuthErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === 'network') return zhTW.state.errorDescription;
    if (error.code === 'rate_limited') return zhTW.auth.errors.rateLimited;
    if (error.code === 'captcha_failed') return zhTW.auth.errors.captchaFailed;
    if (error.code === 'terms_outdated') return zhTW.auth.errors.termsOutdated;
  }
  return zhTW.auth.errors.failed;
}
