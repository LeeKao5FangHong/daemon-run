// 01-member/README.md User.gender；名稱依詞彙表（docs/specs/shared/glossary.md）
// profiles 還沒有 gender 欄位（#64 新增），加上後改放 enums.ts 並納入 enums.test.ts 的比對

export const GENDERS = ['male', 'female', 'undisclosed'] as const;
export type Gender = (typeof GENDERS)[number];
