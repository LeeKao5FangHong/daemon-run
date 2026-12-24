/// <reference types="vitest/config" />
import path from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// App 建置（npm run build:app）預設的 API 網址；要連其他後端時用 VITE_API_ORIGIN 覆寫（#241）
const APP_API_ORIGIN = 'https://beta.daemon-run.app';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // API_PROXY_TARGET 不加 VITE_ 前綴，只給開發伺服器用，不會打包進前端
  const { API_PROXY_TARGET, VITE_API_ORIGIN } = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss()],
    // App 的頁面在手機本機，API 要用完整網址；網頁版不設定，維持同源的 /api/v1（src/lib/apiClient.ts）
    define:
      mode === 'app'
        ? { 'import.meta.env.VITE_API_ORIGIN': JSON.stringify(VITE_API_ORIGIN || APP_API_ORIGIN) }
        : undefined,
    server: {
      // 開發時前端與 API 同源：/api/v1/... 轉到 dev 專案的 api 函式（21-supabase-schema design.md
      // 「前端一律呼叫 /api/v1」）。正式環境由部署平台的轉發設定做同樣的事。
      proxy: API_PROXY_TARGET
        ? {
            // 結尾的 / 讓 /api-docs（Swagger UI 靜態頁）不被轉發
            '/api/': {
              target: API_PROXY_TARGET,
              changeOrigin: true,
              rewrite: (requestPath) => requestPath.replace(/^\/api\//, '/functions/v1/api/'),
            },
          }
        : undefined,
    },
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, 'src'),
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      // 連資料庫的整合測試用 npm run test:db（vitest.db.config.ts）；supabase/functions 的純計算模組照常在這裡測
      // e2e/ 是 Playwright 的測試，用 npm run test:e2e 跑
      // .claude/ 下可能有其他 session 的 worktree，不屬於這個分支
      exclude: ['**/node_modules/**', 'supabase/tests/**', 'e2e/**', '.claude/**'],
    },
  };
});
