import { Icon, type IconProps } from './Icon';

// 菱形（鑽石）：實心外形加一塊淺色切面，慶祝畫面的裝飾用
export function DiamondIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2L21 12L12 22L3 12Z" fill="currentColor" />
      <path d="M12 2L16 12L12 22L8 12Z" fill="white" fillOpacity="0.35" />
    </Icon>
  );
}
