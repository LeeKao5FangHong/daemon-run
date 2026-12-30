/// <reference types="vitest/config" />
import { copyFile } from 'node:fs/promises';
import path from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv, type Plugin } from 'vite';

// 打包後多一份 404.html，內容和 index.html 相同（#281）。Vercel 找不到檔案、也沒有符合的 rewrites 時
// 用它回應並帶 404 狀態碼；App 載入後由路由顯示找不到頁面
function notFoundPage(): Plugin {
  return {
    name: 'not-found-page',
    apply: 'build',
    async writeBundle({ dir = 'dist' }) {
      await copyFile(path.join(dir, 'index.html'), path.join(dir, '404.html'));
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // API_PROXY_TARGET 不加 VITE_ 前綴，只給開發伺服器用，不會打包進前端
  const { API_PROXY_TARGET } = loadEnv(mode, process.cwd(), '');

  return {
    plugins: [react(), tailwindcss(), notFoundPage()],
    server: {
      // 本機測綠界付款時用 Cloudflare quick tunnel 把開發伺服器開成公開網址（supabase/README.md
      // 「本機測試綠界付款」）。Vite 預設擋下 Host 不是 localhost 的請求，只影響開發伺服器
      allowedHosts: ['.trycloudflare.com'],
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
