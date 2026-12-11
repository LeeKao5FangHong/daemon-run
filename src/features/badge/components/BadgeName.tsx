import { Fragment } from 'react';

// 徽章名稱裡的數字若後面剛好換行，數字連同後面的字一起換到下一行：
// 數字與它後面緊接的一段字（可隔一個空白）綁成不換行
const NUMBER_WITH_NEXT = /(\d[\d,.]*(?:\s*[^\s\d]+)?)/;

const EIGHT_CJK = /^\p{Script=Han}{8}$/u;

export function BadgeName({ name }: { name: string }) {
  // 剛好八個中文字，固定四四換行
  if (EIGHT_CJK.test(name)) {
    return (
      <>
        {name.slice(0, 4)}
        <br />
        {name.slice(4)}
      </>
    );
  }
  return (
    <>
      {name.split(NUMBER_WITH_NEXT).map((part, index) =>
        // split 帶括號時，奇數位置是符合的片段
        index % 2 === 1 ? (
          <span key={index} className="whitespace-nowrap">
            {part}
          </span>
        ) : (
          <Fragment key={index}>{part}</Fragment>
        ),
      )}
    </>
  );
}
