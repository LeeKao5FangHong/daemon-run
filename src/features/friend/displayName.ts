// 好友在列表上的名稱：有備註時主要顯示備註，原本的名稱以小字顯示在旁邊（FR-FRND-11，暫定）
export function displayNameOf(person: { name: string; remark: string | null }) {
  return {
    primary: person.remark ?? person.name,
    secondary: person.remark ? person.name : null,
  };
}
