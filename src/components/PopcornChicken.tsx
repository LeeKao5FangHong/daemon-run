import box from '@/assets/popcorn-chicken/box.png';
import double from '@/assets/popcorn-chicken/double.png';
import pile from '@/assets/popcorn-chicken/pile.png';
import single from '@/assets/popcorn-chicken/single.png';

const PICTURES = { single, pile, box, double };

type PopcornChickenProps = {
  // 單塊（儲值幣本身）、一堆、一盒、兩盒
  variant?: keyof typeof PICTURES;
  // 給高度就好，寬度照圖的比例
  className?: string;
};

// 鹹酥雞（儲值幣）的插圖。裝飾用，意思由旁邊的文字表達（NFR-COM-06）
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
