// 通知信的共用外框（#40）。外觀照 Penpot「#27 通知」的 Email 樣板，與 supabase/templates/recovery.html 一致：
// 頁首深藍、內文白底、頁尾米色；深色模式只在支援 prefers-color-scheme 的信箱（Apple 郵件等）套用。
// 信件只能用表格排版與寫在標籤上的樣式，React Email 的元件會輸出表格；網路字體多數信箱不載入，字型要寫備用字。
import {
  Body,
  Column,
  Container,
  Head,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Text,
} from '@react-email/components';
import type { ReactNode } from 'react';

import { colors } from './emailStyles.ts';

/** 圖片要用公開網址：信件裡不能用相對路徑，也不能是 Supabase 網域。用 beta 站：daemon-run.vercel.app 停在舊版，沒有這張圖 */
const APP_ICON_URL = 'https://beta.daemon-run.app/email/app-icon.png';

const fontFamily = "'Noto Sans TC', 'PingFang TC', 'Microsoft JhengHei', 'Heiti TC', sans-serif";

const darkModeCss = `
:root { color-scheme: light dark; supported-color-schemes: light dark; }
@media (prefers-color-scheme: dark) {
  .dm-page { background-color: #0b1a2e !important; }
  .dm-card { background-color: #142a45 !important; }
  .dm-header { background-color: #0f213a !important; }
  .dm-light, .dm-light a { color: #f2f6fb !important; }
  .dm-muted { color: #9fb3cc !important; }
  .dm-footer { background-color: #0b1a2e !important; color: #9fb3cc !important; }
  .dm-footer a { color: #a7dffa !important; }
  .dm-btn { background-color: #a7dffa !important; border-color: #a7dffa !important; color: #0a3f77 !important; }
  .dm-box { background-color: #0b1a2e !important; border-color: #2e4f78 !important; }
}`;

/**
 * 一列滿版區塊。內距要寫在儲存格上：Section 的 style 會落在 <table>，Gmail 會忽略表格的 padding，
 * 內容就會貼齊卡片邊緣
 */
function Band({
  className,
  backgroundColor,
  padding,
  children,
}: {
  className?: string;
  backgroundColor?: string;
  padding: string;
  children: ReactNode;
}) {
  return (
    <Section className={className} style={backgroundColor ? { backgroundColor } : undefined}>
      <Row>
        <Column style={{ padding }}>{children}</Column>
      </Row>
    </Section>
  );
}

type EmailLayoutProps = {
  /** 信箱列表的預覽文字 */
  preview: string;
  title: string;
  children: ReactNode;
  /** 頁尾第一行，例如帳號安全信的「無法取消訂閱」說明 */
  footerNote?: string;
  /** 頁尾下方的附加內容，例如每週摘要的退訂連結；帳號安全信不放 */
  footerExtra?: ReactNode;
};

export function EmailLayout({
  preview,
  title,
  children,
  footerNote,
  footerExtra,
}: EmailLayoutProps) {
  return (
    <Html lang="zh-Hant">
      <Head>
        <meta name="color-scheme" content="light dark" />
        <meta name="supported-color-schemes" content="light dark" />
        <title>{title}</title>
        <style>{darkModeCss}</style>
      </Head>
      <Preview>{preview}</Preview>
      <Body className="dm-page" style={{ margin: 0, padding: 0, backgroundColor: colors.cream }}>
        <Container
          className="dm-card"
          style={{
            maxWidth: '600px',
            width: '100%',
            borderRadius: '16px',
            overflow: 'hidden',
            backgroundColor: colors.white,
            fontFamily,
            color: colors.primary,
          }}
        >
          <Band className="dm-header" backgroundColor={colors.primary} padding="14px 40px">
            <Row>
              <Column style={{ width: '60px', verticalAlign: 'top' }}>
                <Img
                  src={APP_ICON_URL}
                  width="48"
                  height="48"
                  alt=""
                  style={{ display: 'block', border: 0 }}
                />
              </Column>
              <Column style={{ verticalAlign: 'top' }}>
                <Text
                  className="dm-light"
                  style={{
                    margin: 0,
                    fontSize: '26px',
                    lineHeight: '30px',
                    fontWeight: 700,
                    color: colors.cream,
                  }}
                >
                  daemon run
                </Text>
                <Text
                  style={{
                    margin: 0,
                    paddingLeft: '1px',
                    fontSize: '11px',
                    lineHeight: '18px',
                    fontWeight: 700,
                    letterSpacing: '2px',
                    color: colors.sky,
                  }}
                >
                  MOVE. PLAY. LEVEL UP
                </Text>
              </Column>
            </Row>
          </Band>
          <Band padding="32px 40px">{children}</Band>
          <Band className="dm-footer" backgroundColor={colors.cream} padding="20px 40px">
            <Text
              style={{ margin: 0, fontSize: '12px', lineHeight: '26px', color: colors.footerText }}
            >
              {footerNote && (
                <>
                  {footerNote}
                  <br />
                </>
              )}
              這封信由 daemon run 自動寄出，請勿直接回覆。
            </Text>
            {footerExtra}
          </Band>
        </Container>
      </Body>
    </Html>
  );
}
