// 累計爬升與下降（FR-REC-25）：高度相對參考高度變化滿門檻才計入，濾掉 GPS 高度雜訊。
// GPS 上傳、GPX 匯入與區段計算共用，三處結果才會一致。
// 只用標準 TypeScript，不用 Deno 專屬 API，讓 Vitest 能直接 import。

export interface ElevationAccumulator {
  /** 加入下一個高度；null（這一點沒有高度）視同中斷，下一個高度重新起算 */
  add(altM: number | null): void;
  /** 下一個非 null 高度成為爬升與下降的參考高度（暫停、訊號中斷後呼叫） */
  reset(): void;
  readonly ascentM: number;
  readonly descentM: number;
}

/**
 * 爬升：低於參考高度就把參考移到這一點；高出參考滿 stepM 才把差值計入並移動參考。
 * 下降反過來，另有自己的參考高度。stepM 為 0 時等於逐點正負高度差的加總。
 */
export function createElevationAccumulator(stepM: number): ElevationAccumulator {
  let ascentM = 0;
  let descentM = 0;
  let ascentRef: number | null = null;
  let descentRef: number | null = null;

  return {
    add(altM) {
      if (altM === null) {
        // 舊的逐點加總只算相鄰兩點都有高度的差；缺值時重新起算，門檻 0 才會與舊版本結果相同（NFR-REC-02）
        ascentRef = null;
        descentRef = null;
        return;
      }
      if (ascentRef === null || descentRef === null) {
        ascentRef = altM;
        descentRef = altM;
        return;
      }
      if (altM < ascentRef) ascentRef = altM;
      else if (altM - ascentRef >= stepM) {
        ascentM += altM - ascentRef;
        ascentRef = altM;
      }
      if (altM > descentRef) descentRef = altM;
      else if (descentRef - altM >= stepM) {
        descentM += descentRef - altM;
        descentRef = altM;
      }
    },
    reset() {
      ascentRef = null;
      descentRef = null;
    },
    get ascentM() {
      return ascentM;
    },
    get descentM() {
      return descentM;
    },
  };
}
