import { zhTW } from '@/locales/zh-TW';

import type { UnlockProgress, UnlockRule } from './types';

const text = zhTW.character.unlock;

// 「冬季運動 5 次」這類條件文字（FR-CHAR-08）
export function unlockConditionText(rule: UnlockRule | null): string {
  if (rule === null) return text.tbd();
  return text[rule.metric](rule.threshold);
}

// 「12 / 20」；沒有進度資料時是 null
export const unlockProgressText = (progress: UnlockProgress | null) =>
  progress ? text.progress(progress.current, progress.target) : null;
