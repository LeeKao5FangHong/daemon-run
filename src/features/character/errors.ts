// 購買與儲存造型的錯誤。後端（#142）定案前由範例實作丟出；接後端時在 api.http.ts 把 API 的錯誤代碼轉成這幾種
export type CharacterErrorCode =
  'insufficient_funds' | 'already_owned' | 'not_purchasable' | 'not_owned' | 'not_found';

export class CharacterError extends Error {
  readonly code: CharacterErrorCode;

  constructor(code: CharacterErrorCode) {
    super(code);
    this.name = 'CharacterError';
    this.code = code;
  }
}
