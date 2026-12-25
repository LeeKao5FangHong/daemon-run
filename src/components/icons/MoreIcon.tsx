import { Icon, type IconProps } from './Icon';

// 更多：三個點，預設橫排；isVertical 時直排
export function MoreIcon({ isVertical = false, ...props }: IconProps & { isVertical?: boolean }) {
  return (
    <Icon {...props} className={`${props.className ?? ''} ${isVertical ? 'rotate-90' : ''}`}>
      <circle cx="5" cy="12" r="2" fill="currentColor" />
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <circle cx="19" cy="12" r="2" fill="currentColor" />
    </Icon>
  );
}
