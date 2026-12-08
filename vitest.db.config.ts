// npm run test:db：連共用 dev 專案的資料庫與端點整合測試（21-supabase-schema design.md
// 「開發與測試連共用的雲端專案，測試全部用 Vitest」）。前端測試仍用 vite.config.ts，不連網路。
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// oxlint 的 import/no-default-export 對設定檔例外，與 vite.config.ts 相同
export default defineConfig(({ mode }) => ({
  test: {
    environment: 'node',
    include: ['supabase/tests/**/*.test.ts'],
    // 讀 .env.test.local（Vitest 的 mode 是 test）；不限 VITE_ 前綴
    env: loadEnv(mode, process.cwd(), ''),
    // 連雲端專案，比本機慢
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // 共用專案上一次只跑一個測試檔，避免同時建立大量測試帳號
    fileParallelism: false,
  },
}));
