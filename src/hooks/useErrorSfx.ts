import { useEffect } from 'react';

import { useSfx } from './useSfx';

// 錯誤提示出現或內容改變時播放錯誤音效（FR-SND-08）；沒有錯誤時傳 undefined
export function useErrorSfx(message: string | undefined) {
  const { playSfx } = useSfx();
  useEffect(() => {
    if (message) playSfx('error');
  }, [message, playSfx]);
}
