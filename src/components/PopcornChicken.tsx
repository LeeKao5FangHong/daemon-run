import box from '@/assets/popcorn-chicken/box.svg';
import double from '@/assets/popcorn-chicken/double.svg';
import pile from '@/assets/popcorn-chicken/pile.svg';
import single from '@/assets/popcorn-chicken/single.svg';

const PICTURES = { single, pile, box, double };

export type PopcornChickenVariant = keyof typeof PICTURES;

type PopcornChickenProps = {
  // 單顆（儲值幣本身）、三顆、一桶、兩桶
  variant?: PopcornChickenVariant;
  // 給高度就好，寬度照圖的比例
  className?: string;
};

// 鹹酥雞（儲值幣）的插圖，同 Penpot「插圖：鹽酥雞、荷包蛋、錢幣」。裝飾用，意思由旁邊的文字表達（NFR-COM-06）
export function PopcornChicken({ variant = 'single', className = 'h-6' }: PopcornChickenProps) {
  return (
    <img
      src={PICTURES[variant]}
      alt=""
      data-variant={variant}
      className={`w-auto shrink-0 ${className}`}
    />
  );
}
