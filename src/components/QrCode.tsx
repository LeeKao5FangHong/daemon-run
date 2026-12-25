import QRCode from 'qrcode';
import { useMemo } from 'react';

type QrCodeProps = {
  // 要編進 QR code 的文字，例如加好友連結
  value: string;
  // 給讀螢幕的人聽的說明
  label: string;
  className?: string;
};

// QR code（SVG，黑底白格以外的顏色跟著文字色）。四周留 2 格空白，掃描器才認得出邊界
export function QrCode({ value, label, className = 'size-40' }: QrCodeProps) {
  const { size, path } = useMemo(() => {
    const { modules } = QRCode.create(value, { errorCorrectionLevel: 'M' });
    const cells: string[] = [];
    for (let row = 0; row < modules.size; row += 1) {
      for (let col = 0; col < modules.size; col += 1) {
        if (modules.get(row, col)) cells.push(`M${col + 2} ${row + 2}h1v1h-1z`);
      }
    }
    return { size: modules.size, path: cells.join('') };
  }, [value]);

  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${size + 4} ${size + 4}`}
      shapeRendering="crispEdges"
      className={`rounded-input bg-white ${className}`}
    >
      <path d={path} fill="#000" />
    </svg>
  );
}
