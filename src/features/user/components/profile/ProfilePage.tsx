import { useSearchParams } from 'react-router';

import { SceneryPageFrame } from '@/components/SceneryPageFrame';
import { zhTW } from '@/locales/zh-TW';

import { SettingsSections } from './SettingsSections';

// 設定頁；沒有設計稿，版面與文字暫定
export function ProfilePage() {
  // ?section=：進頁後展開並捲到該區塊（通知頁的設定鈕）
  const section = useSearchParams()[0].get('section');
  const openSection =
    section === 'profile' || section === 'goal' || section === 'notify' ? section : undefined;

  return (
    <SceneryPageFrame title={zhTW.menu.settings} isCard>
      <SettingsSections openSection={openSection} />
    </SceneryPageFrame>
  );
}
