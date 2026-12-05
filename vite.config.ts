/// <reference types="vitest/config" />
import path from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // API_PROXY_TARGET 不加 VITE_ 前綴，只給開發伺服器用，不會打包進前端
  const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss()],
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
      // 前端測試不連真正的 Supabase（react-patterns.md「測試」）；給假值只是讓 lib/supabase.ts 能載入
      env: {
        VITE_SUPABASE_URL: 'http://localhost:54321',
        VITE_SUPABASE_ANON_KEY: 'test-anon-key',
      },
      // 連資料庫的整合測試用 npm run test:db（vitest.db.config.ts）；supabase/functions 的純計算模組照常在這裡測
      // .claude/ 下可能有其他 session 的 worktree，不屬於這個分支
      exclude: ['**/node_modules/**', 'supabase/tests/**', '.claude/**'],
    },
  };
});
