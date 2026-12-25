// 每週摘要信（Penpot 27-04d；FR-NOTI-06、notification.md「每週摘要」）。
// 運動量以熱量表示，不顯示距離與努力值；附趨勢頁連結與一次性退訂連結。
import { Heading, Link, Text } from '@react-email/components';

import { weeklySummaryLines, type WeeklySummaryData } from '../weeklySummaryText.ts';
import { EmailLayout } from './EmailLayout.tsx';
import { colors, textStyles } from './emailStyles.ts';

export interface WeeklySummaryEmailProps extends WeeklySummaryData {
  nickname: string;
  /** 前端網址（APP_URL），趨勢按鈕連到這裡 */
  appUrl: string;
  unsubscribeUrl: string;
}

export function weeklySummarySubject(data: WeeklySummaryData): string {
  return `daemon run 每週摘要：${weeklySummaryLines(data).range}`;
}

export function WeeklySummaryEmail(props: WeeklySummaryEmailProps) {
  const lines = weeklySummaryLines(props);
  return (
    <EmailLayout
      preview={lines.headline}
      title={weeklySummarySubject(props)}
      footerExtra={
        <Text style={{ margin: 0, fontSize: '12px', lineHeight: '26px', color: colors.footerText }}>
          不想再收到每週摘要信？{' '}
          <Link href={props.unsubscribeUrl} style={{ color: colors.primary }}>
            取消訂閱每週摘要
          </Link>
        </Text>
      }
    >
      <Heading as="h1" className="dm-light" style={textStyles.heading}>
        上週（{lines.range}）的運動摘要
      </Heading>
      <Text className="dm-light" style={textStyles.body}>
        {props.nickname ? `嗨，${props.nickname}：` : '嗨：'}
        <br />
        {lines.headline}
      </Text>
      {lines.details.map((line) => (
        <Text key={line} className="dm-light" style={textStyles.body}>
          {line}
        </Text>
      ))}
      <Link className="dm-btn" href={`${props.appUrl}/trends`} style={textStyles.button}>
        查看完整趨勢
      </Link>
    </EmailLayout>
  );
}
