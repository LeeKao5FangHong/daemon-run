// 會員功能的 Query key（react-patterns.md「API 與資料取得」）
export const authKeys = {
  all: ['auth'] as const,
  session: () => ['auth', 'session'] as const,
};

export const userKeys = {
  all: ['user'] as const,
  profile: () => ['user', 'profile'] as const,
};
