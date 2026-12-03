import { zhTW } from '@/locales/zh-TW';

// 專案骨架的暫時首頁，第一個功能頁面完成後刪除
export function PlaceholderPage() {
  return (
    <main className="p-6">
      <h1 className="text-2xl font-bold">{zhTW.app.name}</h1>
      <p className="mt-2">{zhTW.app.placeholder}</p>
    </main>
  );
}
