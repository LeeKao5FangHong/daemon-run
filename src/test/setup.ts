import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// 沒有開啟 Vitest globals，需要自己在每個測試後清除 render 的畫面
afterEach(() => {
  cleanup();
});
