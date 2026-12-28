import { Icon, type IconProps } from './Icon';

// 報紙：每週摘要
export function NewspaperIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M5 4h11a1 1 0 011 1v15H6a2 2 0 01-2-2V5a1 1 0 011-1zM17 9h2a1 1 0 011 1v8a2 2 0 01-2 2h-1M7 8h7M7 12h7M7 16h4"
        stroke="currentColor"
        strokeWidth="2"
      />
    </Icon>
  );
}
