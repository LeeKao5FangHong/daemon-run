import { zhTW } from '@/locales/zh-TW';

// 專案骨架的暫時首頁，第一個功能頁面完成後刪除
export function PlaceholderPage() {
  return (
    <div>
      <h2 className="text-title">{zhTW.app.name}</h2>
      <p className="mt-2">{zhTW.app.placeholder}</p>
    </div>
  );
}
