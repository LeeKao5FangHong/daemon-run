import { accessoryThumbUrl } from '../accessoryArt';

type AccessoryThumbProps = {
  accessoryId: string;
  className?: string;
};

// 配件的單品圖；沒有圖時不畫破圖，只留空白（名稱在旁邊的文字）
export function AccessoryThumb({ accessoryId, className = 'h-14 w-auto' }: AccessoryThumbProps) {
  const url = accessoryThumbUrl(accessoryId);
  if (!url) return <span aria-hidden="true" className={className} />;
  return <img src={url} alt="" className={`object-contain ${className}`} />;
}
