/// <reference types="vitest/config" />
import path from 'node:path';

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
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
    exclude: ['**/node_modules/**', 'supabase/tests/**'],
  },
});
