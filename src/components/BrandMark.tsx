import appIcon from '@/assets/brand/app-icon.png';
import { zhTW } from '@/locales/zh-TW';

// 品牌區塊：App 圖示、名稱與標語（設計規格 1. 品牌，同驗證信頁首）。
// 歡迎、登入、註冊到首頁之前的畫面放在左上角（只有電腦版）
export function BrandMark() {
  return (
    <div className="pointer-events-none flex items-start gap-2 text-primary select-none night:text-white">
      <img src={appIcon} alt="" width={36} height={36} className="size-9 shrink-0" />
      <div>
        <p className="text-body leading-5 font-bold">{zhTW.app.brandName}</p>
        <p className="text-micro leading-3.5 font-bold tracking-widest">{zhTW.app.tagline}</p>
      </div>
    </div>
  );
}
