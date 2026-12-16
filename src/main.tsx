import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

import { App } from '@/app/App';
import { applyStoredMotion } from '@/lib/motion';
import { applyStoredTheme } from '@/lib/theme';
import '@/styles/index.css';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('index.html 缺少 #root 元素');
}

applyStoredMotion();
applyStoredTheme();

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
