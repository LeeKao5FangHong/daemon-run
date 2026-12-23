import { zhTW } from '@/locales/zh-TW';

import type { UnlockRule } from './types';

const text = zhTW.character.unlock;

// 「冬季運動 5 次」這類條件文字（FR-CHAR-08）
export const unlockConditionText = (rule: UnlockRule): string => text[rule.metric](rule.threshold);
