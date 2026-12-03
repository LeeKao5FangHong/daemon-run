import { createClient } from '@supabase/supabase-js';

// 只有 lib/supabase.ts、lib/auth.supabase.ts 與各功能的 api.supabase.ts 可以 import 這個檔案
// （react-patterns.md「API 與資料」）。URL 與 anon key 來自 .env.local。

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    '缺少 VITE_SUPABASE_URL 或 VITE_SUPABASE_ANON_KEY：請把 .env.example 複製成 .env.local 並填入',
  );
}

export const supabase = createClient(url, anonKey);

export { ApiError, fromFunctionResponse, toApiError } from './apiError';
export type { ApiErrorCode } from './apiError';
