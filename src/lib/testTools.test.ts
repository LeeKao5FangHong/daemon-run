import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

// 開關在模組載入時就決定，所以每次換完環境變數都重新載入
async function loadFlag(isDev: boolean, value?: string) {
  vi.stubEnv('DEV', isDev);
  vi.stubEnv('VITE_ENABLE_TEST_TOOLS', value);
  vi.resetModules();
  return (await import('./testTools')).isTestToolsEnabled;
}

describe('測試功能的開關', () => {
  it.each([undefined, '', 'false', 'TRUE', '1'])(
    'NFR-COM-14 正式建置的 VITE_ENABLE_TEST_TOOLS 為 %j 時關閉',
    async (value) => {
      expect(await loadFlag(false, value)).toBe(false);
    },
  );

  it('NFR-COM-14 正式建置的 VITE_ENABLE_TEST_TOOLS 為 "true" 時開啟', async () => {
    expect(await loadFlag(false, 'true')).toBe(true);
  });

  it('NFR-COM-14 開發伺服器不用設定就開啟', async () => {
    expect(await loadFlag(true)).toBe(true);
  });
});
