import QRCode from 'qrcode';
import { useMemo } from 'react';

type QrCodeProps = {
  // 要編進 QR code 的文字，例如加好友連結
  value: string;
  // 給讀螢幕的人聽的說明
  label: string;
  className?: string;
  // 放在正中間的小圖（例如 App 圖示）。有圖時容錯提高到 H（最多可遮 30%），圖只佔中間約五分之一寬
  logoSrc?: string;
};

// 圖的邊長佔整個 QR code 邊長的比例，外加一格白邊。遮住的面積約 7%，遠低於 H 級可補回的 30%
const LOGO_RATIO = 0.21;
const LOGO_PADDING = 1;

type LogoBox = { x: number; y: number; size: number; padded: number };

// 算出 QR code 的格子；有圖時把中間要放圖的格子留白。座標不含四周的空白
export function buildQr(value: string, hasLogo: boolean) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: hasLogo ? 'H' : 'M' });
  const size = modules.size;
  let logo: LogoBox | undefined;
  if (hasLogo) {
    const side = Math.round(size * LOGO_RATIO);
    // 取奇偶與整體相同，圖才能正好置中
    const logoSize = (size - side) % 2 === 0 ? side : side + 1;
    const x = (size - logoSize) / 2;
    logo = { x, y: x, size: logoSize, padded: logoSize + LOGO_PADDING * 2 };
  }
  const isCovered = (row: number, col: number) =>
    logo !== undefined &&
    row >= logo.y - LOGO_PADDING &&
    row < logo.y + logo.size + LOGO_PADDING &&
    col >= logo.x - LOGO_PADDING &&
    col < logo.x + logo.size + LOGO_PADDING;
  const isDark = (row: number, col: number) => modules.get(row, col) === 1 && !isCovered(row, col);
  return { size, isDark, logo };
}

// QR code（SVG，黑底白格以外的顏色跟著文字色）。四周留 2 格空白，掃描器才認得出邊界
export function QrCode({ value, label, className = 'size-40', logoSrc }: QrCodeProps) {
  const { size, path, logo } = useMemo(() => {
    const qr = buildQr(value, logoSrc !== undefined);
    const cells: string[] = [];
    for (let row = 0; row < qr.size; row += 1) {
      for (let col = 0; col < qr.size; col += 1) {
        if (qr.isDark(row, col)) cells.push(`M${col + 2} ${row + 2}h1v1h-1z`);
      }
    }
    return { size: qr.size, path: cells.join(''), logo: qr.logo };
  }, [value, logoSrc]);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size + 4} ${size + 4}`}
      shapeRendering="crispEdges"
      className={`rounded-input bg-white ${className}`}
    >
      <path d={path} fill="#000" />
      {logo && logoSrc && (
        <image
          href={logoSrc}
          x={logo.x + 2}
          y={logo.y + 2}
          width={logo.size}
          height={logo.size}
          // 圖是圓角方形，縮放時不要變形
          preserveAspectRatio="xMidYMid meet"
          shapeRendering="auto"
        />
      )}
    </svg>
  );
}
