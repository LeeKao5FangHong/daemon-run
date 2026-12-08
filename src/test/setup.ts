import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

import { installIntersectionObserver, resetIntersectionObservers } from './intersection';

// 沒有開啟 Vitest globals，需要自己在每個測試後清除 render 的畫面
afterEach(() => {
  cleanup();
  resetIntersectionObservers();
});

installIntersectionObserver();

// jsdom 還沒有實作 <dialog> 的開關方法
HTMLDialogElement.prototype.showModal ??= function showModal(this: HTMLDialogElement) {
  this.open = true;
};
HTMLDialogElement.prototype.close ??= function close(this: HTMLDialogElement) {
  this.open = false;
};
