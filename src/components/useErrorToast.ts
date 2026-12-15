import { useEffect } from 'react';

import { showErrorToast } from '@/lib/errorToastStore';

// 紅字錯誤出現或改變時，同一句再用小提示顯示一次
export function useErrorToast(message: string | undefined) {
  useEffect(() => {
    if (message) showErrorToast(message);
  }, [message]);
}
