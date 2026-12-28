import { useEffect, useId, useState } from 'react';

import { prefersStillness } from '@/lib/motion';
import type { ActivityType } from '@/types/activity';

import { scopeIds, useMascotLook } from './mascotLook';
import { motionPose, MOTION_VIEW_BOX, type MotionState } from './motionPose';

// 一個動作週期的毫秒數
const CYCLE_MS: Record<ActivityType, number> = { walk: 750, run: 480, ride: 900 };
// 喘氣時一次呼吸的毫秒數；開始前的平靜呼吸固定較慢
const PANT_MS: Record<ActivityType, number> = { walk: 1100, run: 800, ride: 1300 };
const REST_MS = 2600;

type MascotMotionProps = {
  type: ActivityType;
  /** move 運動中、rest 開始前休息、pant 暫停時喘氣、tired 邊跑邊喘 */
  state: MotionState;
  className?: string;
  // 停在固定的一格不動
  isStill?: boolean;
};

// 在運動地板上朝左走路、跑步或騎車的角色。開始前站著休息、暫停時喘氣；系統要求減少動態效果時不動
export function MascotMotion({ type, state, className = '', isStill = false }: MascotMotionProps) {
  const [phase, setPhase] = useState(0.12);
  // 側面姿勢沒有自己的配件圖，直接套正面站姿的穿戴圖
  const { colorHex, face, hat, accessory, sock, special } = useMascotLook();
  const art = {
    face: face?.art.stand,
    hat: hat?.art.stand,
    accessory: accessory?.art.stand,
    special: special?.art.stand,
    // 襪子沒有側面的穿戴圖：把單品圖綁在腿上
    sock: sock?.legSock,
    sockRide: sock?.legSockRide,
  };
  const scope = useId().replace(/[^\w-]/g, '');

  useEffect(() => {
    if (isStill || prefersStillness()) return;
    const cycle = state === 'rest' ? REST_MS : (state === 'pant' ? PANT_MS : CYCLE_MS)[type];
    let frame = 0;
    let last: number | undefined;
    const step = (time: number) => {
      const passed = time - (last ?? time);
      last = time;
      setPhase((current) => (current + passed / cycle) % 1);
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [type, state, isStill]);

  return (
    <svg
      aria-hidden="true"
      data-testid="mascot-motion"
      viewBox={MOTION_VIEW_BOX[type]}
      className={className}
      // 帽子、耳罩會超出畫布
      overflow="visible"
      // 內容由 motionPose 以常數與數字組成，沒有外部輸入
      dangerouslySetInnerHTML={{
        __html: scopeIds(motionPose(type, phase, state, colorHex, art), scope),
      }}
    />
  );
}
