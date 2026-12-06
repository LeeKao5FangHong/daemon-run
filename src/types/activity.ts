// 名稱依詞彙表（docs/specs/shared/glossary.md）
export const ACTIVITY_TYPES = ['walk', 'run', 'ride'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];
