// 帳號安全通知信（#40；FR-NOTI-06、FR-NOTI-10）：新裝置登入、密碼變更、帳號待刪除共用，
// 版面照 Penpot「#27 通知」27-04c1／c2／c3。不可關閉，不附退訂。
import { Heading, Link, Section, Text } from '@react-email/components';

import type { AccountSecurityContent } from './accountSecurityContent.ts';
import { EmailLayout } from './EmailLayout.tsx';
import { textStyles } from './emailStyles.ts';

export type AccountSecurityEmailProps = {
  content: AccountSecurityContent;
  /** 前端網址（例如 https://beta.daemon-run.app）；不知道時不放按鈕 */
  appUrl?: string;
};

export function AccountSecurityEmail({ content, appUrl }: AccountSecurityEmailProps) {
  const { heading, intro, box, reassurance, warning, action } = content;
  const button = appUrl && (
    <Link className="dm-btn" href={`${appUrl}${action.path}`} style={textStyles.button}>
      {action.label}
    </Link>
  );
  return (
    <EmailLayout
      preview={content.preview}
      title={content.subject}
      footerNote="這是帳號安全通知，為了保護你的帳號，無法取消訂閱。"
    >
      <Heading as="h1" className="dm-light" style={textStyles.heading}>
        {heading}
      </Heading>
      <Text className="dm-light" style={textStyles.body}>
        {intro.map((line, index) => (
          <span key={line}>
            {index > 0 && <br />}
            {line}
          </span>
        ))}
      </Text>
      <Section className="dm-box dm-light" style={textStyles.box}>
        <Text style={textStyles.boxTitle}>{box.title}</Text>
        {box.lines.map((line) => (
          <Text key={line} style={textStyles.boxLine}>
            {line}
          </Text>
        ))}
      </Section>
      {action.placement === 'afterBox' && button}
      {reassurance && (
        <Text className="dm-light" style={textStyles.body}>
          {reassurance}
        </Text>
      )}
      <Section style={textStyles.warningBox}>
        <Text style={textStyles.boxTitle}>{warning.title}</Text>
        <Text style={textStyles.boxLine}>{warning.text}</Text>
      </Section>
      {action.placement === 'afterWarning' && button}
    </EmailLayout>
  );
}
