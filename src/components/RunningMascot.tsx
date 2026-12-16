import { MascotMotion } from './MascotMotion';

// 水滴：尖端在上。轉 -45 度後尖端朝左上，在頭的右側從左上往右下流
const DROP = 'M0-8C3.5-2.5 5 0 5 2.5a5 5 0 0 1-10 0c0-2.5 1.5-5 5-10.5z';

// 載入畫面的角色：和計時頁同一個 Penpot 跑步角色，加上喘氣和流汗（動畫在 index.css）
export function RunningMascot({
  className = '',
  isMoving = true,
}: {
  className?: string;
  isMoving?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`running-mascot relative ${isMoving ? 'is-moving' : ''} ${className}`}
    >
      <MascotMotion type="run" state="tired" isStill={!isMoving} className="w-full" />
      <svg viewBox="0 0 108 124" className="absolute inset-0 size-full overflow-visible">
        {[
          [78, 30],
          [86, 44],
          [78, 56],
        ].map(([x, y]) => (
          <g key={y} transform={`translate(${x} ${y}) rotate(-45)`}>
            <path d={DROP} className="sweat" fill="#9AD7F5" stroke="#0B4A89" strokeWidth="1.5" />
          </g>
        ))}
      </svg>
    </div>
  );
}
