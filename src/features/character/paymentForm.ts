// 導向綠界付款頁（216-ecpay-gem-purchase design.md「前端以隱藏表單導向綠界」）：綠界要求由瀏覽器以表單 POST
// 送出訂單欄位，不能用 fetch 或 iframe。欄位與檢查碼由後端產生，這裡原樣放進 hidden input
export function submitPaymentForm(action: string, fields: Record<string, string>): void {
  const form = document.createElement('form');
  form.method = 'post';
  form.action = action;
  form.hidden = true;
  for (const [name, value] of Object.entries(fields)) {
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = name;
    input.value = value;
    form.append(input);
  }
  document.body.append(form);
  form.submit();
}
