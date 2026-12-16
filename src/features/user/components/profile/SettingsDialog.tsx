import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';

import { PopupDialog } from '@/components/PopupDialog';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { zhTW } from '@/locales/zh-TW';

import { SettingsSections, type SettingsSection } from './SettingsSections';

// 首頁電腦版的設定視窗：內容同設定頁
type SettingsDialogProps = {
  onClose: () => void;
  // 開啟時展開並捲到的區塊
  openSection?: SettingsSection;
};

export function SettingsDialog({ onClose, openSection }: SettingsDialogProps) {
  // 視窗縮到比電腦版窄時改成設定頁
  const navigate = useNavigate();
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const wasDesktop = useRef(isDesktop);
  useEffect(() => {
    if (wasDesktop.current && !isDesktop) {
      onClose();
      void navigate(openSection ? `/profile?section=${openSection}` : '/profile');
    }
    wasDesktop.current = isDesktop;
  }, [isDesktop, navigate, onClose, openSection]);

  return (
    <PopupDialog
      title={zhTW.menu.settings}
      closeLabel={zhTW.menu.closeSettings}
      onClose={onClose}
      isWide
      closeOnBackdrop
    >
      <SettingsSections openSection={openSection} />
    </PopupDialog>
  );
}
