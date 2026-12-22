import egg from '@/assets/fried-egg.svg';

// 荷包蛋（遊戲幣）的插圖，同 Penpot「插圖：鹽酥雞、荷包蛋、錢幣」。裝飾用，意思由旁邊的文字表達（NFR-COM-06）
export function FriedEgg({ className = 'size-6' }: { className?: string }) {
  return <img src={egg} alt="" className={`shrink-0 ${className}`} />;
}
