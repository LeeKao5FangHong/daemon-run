import { useLocation, useNavigate } from 'react-router';

// 從別的頁面進入時回上一頁（保留該頁的網址參數），直接開啟網址時回 fallback
export function useGoBack(fallback: string) {
  const { key } = useLocation();
  const navigate = useNavigate();

  return () => void (key === 'default' ? navigate(fallback) : navigate(-1));
}
