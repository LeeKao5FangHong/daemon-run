import { Icon, type IconProps } from './Icon';

// 星星：isFilled 時塗滿（最愛）
export function StarIcon({ isFilled = false, ...props }: IconProps & { isFilled?: boolean }) {
  return (
    <Icon {...props}>
      <path
        d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8L12 3z"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
        fill={isFilled ? 'currentColor' : 'none'}
      />
    </Icon>
  );
}
