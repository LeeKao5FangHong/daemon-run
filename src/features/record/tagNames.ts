// 可用逗號、頓號、空格或 # 分隔多個標籤；開頭的 # 忽略
export function parseTagNames(text: string): string[] {
  return text.split(/[\s,，、#]+/).filter(Boolean);
}

// 合併後去掉重複，保留第一次出現的順序
export function mergeTagNames(current: string[], added: string[]): string[] {
  return [...new Set([...current, ...added])];
}
