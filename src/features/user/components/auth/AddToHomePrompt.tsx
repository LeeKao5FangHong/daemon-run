import { useState } from 'react';

import { useMediaQuery } from '@/hooks/useMediaQuery';

import { AddToHomeDialog } from './AddToHomeDialog';

// 註冊成功畫面上的加到主畫面教學。只在手機版出現，寬版網頁沒有這一步
export function AddToHomePrompt() {
  const isDesktop = useMediaQuery('(min-width: 64rem)');
  const [isOpen, setOpen] = useState(true);

  if (isDesktop) return null;

  return <AddToHomeDialog isOpen={isOpen} onClose={() => setOpen(false)} />;
}
