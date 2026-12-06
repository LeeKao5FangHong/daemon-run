import { Icon, type IconProps } from './Icon';

export function SortIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 2L15.5 5.5H8.5ZM12 22L8.5 18.5H15.5Z" fill="currentColor" />
      <path d="M4 9L20 9M4 12L20 12M4 15L20 15" stroke="currentColor" strokeWidth="2" />
    </Icon>
  );
}
