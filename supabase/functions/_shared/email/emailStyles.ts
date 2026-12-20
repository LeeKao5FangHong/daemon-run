// 通知信的顏色與文字樣式（#40）：顏色與 supabase/templates 的 Auth 信件一致，字級照 Penpot「#27 通知」27-04c
export const colors = {
  primary: '#0a3f77',
  cream: '#faf8ef',
  sky: '#a7dffa',
  lime: '#ebff76',
  yellow: '#fad54a',
  footerText: '#6b88a6',
  line: '#e4e9e3',
  muted: '#5b748e',
  white: '#ffffff',
} as const;

export const textStyles = {
  heading: {
    margin: 0,
    fontSize: '24px',
    lineHeight: '32px',
    fontWeight: 700,
    color: colors.primary,
  },
  body: {
    margin: '16px 0 0 0',
    fontSize: '15px',
    lineHeight: '26px',
    color: colors.primary,
  },
  box: {
    margin: '16px 0 0 0',
    backgroundColor: colors.cream,
    border: `1.5px solid ${colors.line}`,
    borderRadius: '12px',
    padding: '14px 16px',
    color: colors.primary,
  },
  boxTitle: { margin: 0, fontSize: '15px', lineHeight: '24px', fontWeight: 700 },
  boxLine: { margin: '4px 0 0 0', fontSize: '14px', lineHeight: '23px' },
  // 「不是你本人？」：黃底框（Penpot Box / 警示），深色模式也維持黃底深藍字
  warningBox: {
    margin: '16px 0 0 0',
    backgroundColor: colors.yellow,
    border: `1.5px solid ${colors.yellow}`,
    borderRadius: '12px',
    padding: '14px 16px',
    color: colors.primary,
  },
  // 與驗證信的「驗證信箱」按鈕相同：萊姆綠底、深藍框與字
  button: {
    display: 'inline-block',
    marginTop: '24px',
    backgroundColor: colors.lime,
    border: `2px solid ${colors.primary}`,
    borderRadius: '28px',
    padding: '16px 32px',
    fontSize: '16px',
    lineHeight: '24px',
    fontWeight: 700,
    color: colors.primary,
    textDecoration: 'none',
  },
} as const;
