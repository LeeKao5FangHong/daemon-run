export const notifyKeys = {
  all: ['notifications'] as const,
  list: ['notifications', 'list'] as const,
  unread: (pathname: string) => ['notifications', 'unread', pathname] as const,
  prefs: ['notification-prefs'] as const,
  unsubscribe: (token: string) => ['unsubscribe', token] as const,
};
