import { Icon, type IconProps } from './Icon';

// 依設計稿 03_Login、23_Login_Error 密碼欄的眼睛：圓弧眼形，瞳孔為空心圓
export function EyeIcon(props: IconProps) {
  return (
    <Icon {...props}>
      <path
        d="M2 12C2 12 6 5 12 5C18 5 22 12 22 12C22 12 18 19 12 19C6 19 2 12 2 12Z"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="12" cy="12" r="3" stroke="currentColor" strokeWidth="2" />
    </Icon>
  );
}
