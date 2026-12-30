// 測試用的按鈕、頁面與網址參數是否開放（NFR-COM-14）。之後新增的測試功能也要用這個開關。
// 開發伺服器一律開放；其他建置預設關閉，VITE_ENABLE_TEST_TOOLS=true 才開放（beta 有設，正式站不可設）。
// 只管前端；後端的測試 API 另由 ENABLE_TEST_ENDPOINTS 控制（見 supabase/README.md「測試功能的開關」）
export const isTestToolsEnabled: boolean =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_TEST_TOOLS === 'true';
