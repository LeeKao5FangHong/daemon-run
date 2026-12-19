import { Icon, type IconProps } from './Icon';

// 荷包蛋（遊戲幣）：蛋白外緣微微起伏，中間是蛋黃。同 Penpot 元件庫「Egg 荷包蛋」
export function EggIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M12 3.2C15.2 3 16.6 5 18.6 6.8C20.8 8.8 21.6 11.4 20.4 14C19.3 16.4 19.6 18.6 17 19.8C14.8 20.8 13.2 19.8 10.8 20.6C8 21.4 5.4 20.2 4.4 17.8C3.6 15.8 4.4 14.4 3.6 12.2C2.8 9.8 3.8 7.2 6 5.8C7.8 4.6 9.4 3.3 12 3.2Z"
        transform="rotate(60 12 12)"
        className="fill-surface"
        stroke="currentColor"
        strokeWidth={2}
      />
      <circle cx="12" cy="12" r="4" className="fill-yellow" stroke="currentColor" strokeWidth={2} />
    </Icon>
  );
}
