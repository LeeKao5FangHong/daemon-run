// 每週摘要信（#40；FR-NOTI-06），版面照 Penpot「#27 通知」27-04d／D04d。頁尾附一鍵退訂與通知設定連結。
import { Column, Heading, Link, Row, Section, Text } from '@react-email/components';

import { EmailLayout } from './EmailLayout.tsx';
import { colors, textStyles } from './emailStyles.ts';
import type { WeeklySummaryContent } from './weeklySummaryContent.ts';

export type WeeklySummaryEmailProps = {
  content: WeeklySummaryContent;
  /** 前端網址，按鈕與頁尾連結都連到這裡 */
  appUrl: string;
  /** 免登入的退訂連結（含簽章 token） */
  unsubscribeUrl: string;
};

const statBox = {
  backgroundColor: colors.cream,
  border: `1.5px solid ${colors.line}`,
  borderRadius: '12px',
  padding: '14px 16px',
} as const;

const highlightBox = {
  margin: '16px 0 0 0',
  backgroundColor: colors.white,
  border: `1.5px solid ${colors.line}`,
  borderRadius: '12px',
  padding: '12px 14px',
} as const;

const footerLink = {
  color: colors.primary,
  fontSize: '12px',
  fontWeight: 500,
  textDecoration: 'underline',
} as const;

export function WeeklySummaryEmail({ content, appUrl, unsubscribeUrl }: WeeklySummaryEmailProps) {
  const { heading, range, intro, stats, highlights, action } = content;
  return (
    <EmailLayout
      preview={content.preview}
      title={content.subject}
      footerNote="你會收到這封信，是因為你開啟了每週摘要的信箱通知。"
      footerExtra={
        <Text style={{ margin: 0, fontSize: '12px', lineHeight: '26px' }}>
          <Link href={unsubscribeUrl} style={footerLink}>
            取消訂閱每週摘要
          </Link>
          {'　'}
          <Link href={`${appUrl}/notifications/settings`} style={footerLink}>
            管理通知設定
          </Link>
        </Text>
      }
    >
      <Heading as="h1" className="dm-light" style={textStyles.heading}>
        {heading}
      </Heading>
      <Text
        className="dm-muted"
        style={{
          margin: '8px 0 0 0',
          fontSize: '14px',
          lineHeight: '21px',
          fontWeight: 500,
          color: colors.footerText,
        }}
      >
        {range}
      </Text>
      <Text className="dm-light" style={textStyles.body}>
        {intro.map((line, index) => (
          <span key={line}>
            {index > 0 && <br />}
            {line}
          </span>
        ))}
      </Text>
      <Row style={{ marginTop: '16px' }}>
        {stats.map((stat, index) => (
          <Column
            key={stat.label}
            style={{
              width: '33%',
              verticalAlign: 'top',
              paddingLeft: index === 0 ? 0 : '6px',
              paddingRight: index === stats.length - 1 ? 0 : '6px',
            }}
          >
            <Section className="dm-box dm-light dm-stat" style={statBox}>
              <Text
                className="dm-muted"
                style={{
                  margin: 0,
                  fontSize: '12px',
                  lineHeight: '18px',
                  fontWeight: 500,
                  color: colors.footerText,
                }}
              >
                {stat.label}
              </Text>
              <Text
                style={{
                  margin: '2px 0 0 0',
                  lineHeight: '32px',
                  whiteSpace: 'nowrap',
                  color: colors.primary,
                }}
                className="dm-light"
              >
                <span className="dm-stat-value" style={{ fontSize: '26px', fontWeight: 700 }}>
                  {stat.value}
                </span>
                <span style={{ fontSize: '13px', fontWeight: 500 }}> {stat.unit}</span>
              </Text>
            </Section>
          </Column>
        ))}
      </Row>
      {highlights.map((highlight) => (
        <Section key={highlight.text} className="dm-box" style={highlightBox}>
          <Text
            style={{ margin: 0, fontSize: '14px', lineHeight: '24px', fontWeight: 500 }}
            className="dm-light"
          >
            <span
              style={{
                display: 'inline-block',
                marginRight: '10px',
                padding: '0 10px',
                borderRadius: '12px',
                backgroundColor: highlight.tone === 'lime' ? colors.lime : colors.sky,
                color: colors.primary,
                fontSize: '12px',
                fontWeight: 700,
                lineHeight: '24px',
              }}
            >
              {highlight.tag}
            </span>
            {highlight.text}
          </Text>
        </Section>
      ))}
      <Link className="dm-btn" href={`${appUrl}${action.path}`} style={textStyles.button}>
        {action.label}
      </Link>
    </EmailLayout>
  );
}
