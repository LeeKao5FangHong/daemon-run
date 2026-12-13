// npm run test:e2e：用真的瀏覽器跑跨頁流程（#87）。只在本機執行，不進 CI。
// 後端連共用 dev 專案，與 npm run test:db 共用 .env.test.local。
import { defineConfig, devices } from '@playwright/test';
import { loadEnv } from 'vite';

// 讀 .env.test.local（mode 為 test）；不限 VITE_ 前綴。放進 process.env，測試輔助（e2e/helpers）才讀得到
const env = loadEnv('test', process.cwd(), '');
for (const [key, value] of Object.entries(env)) process.env[key] ??= value;

// 用獨立的埠，不和 npm run dev 或其他 worktree 的開發伺服器搶；需要時以 E2E_PORT 改
const port = Number(process.env.E2E_PORT ?? 5180);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: 'e2e',
  // 共用的 dev 專案上一次只跑一個測試檔，避免同時建立大量測試帳號（同 vitest.db.config.ts）
  fullyParallel: false,
  workers: 1,
  forbidOnly: true,
  // 連雲端專案，比本機慢
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL,
    locale: 'zh-TW',
    timezoneId: 'Asia/Taipei',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  // 手機尺寸：Android Chrome 與 iOS Safari
  projects: [
    { name: 'chromium', use: { ...devices['Pixel 7'] } },
    { name: 'webkit', use: { ...devices['iPhone 14'] } },
  ],
  webServer: {
    command: `npm run dev -- --port ${port} --strictPort`,
    url: baseURL,
    // 不沿用已開著的伺服器，避免測到其他分支的程式
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      // /api 轉到 dev 專案（vite.config.ts）；沒有另外指定時用 .env.test.local 的 SUPABASE_URL
      API_PROXY_TARGET: process.env.API_PROXY_TARGET || process.env.SUPABASE_URL || '',
    },
  },
});
