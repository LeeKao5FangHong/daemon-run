import { Link } from 'react-router';

import type { LegalBlock, LegalInline } from '@/lib/legalMarkdown';

type LegalContentProps = {
  blocks: LegalBlock[];
  // 彈窗裡的連結另開分頁，才不會離開填到一半的表單
  isInDialog?: boolean;
};

const LINK_CLASS = 'focus-ring rounded-sm font-bold underline underline-offset-4';

// 把條款正文顯示成標題、段落、清單。內容是解析後的資料，不使用 dangerouslySetInnerHTML
export function LegalContent({ blocks, isInDialog = false }: LegalContentProps) {
  // 彈窗與網頁的標題已經是上一層，正文從下一層開始
  const Heading = 'h3';
  const SubHeading = 'h4';

  return (
    <div className="flex flex-col gap-3 text-left text-body wrap-anywhere">
      {blocks.map((block, index) => {
        // 正文發布後不會變動，順序就是身分
        const key = `${block.type}-${index}`;
        if (block.type === 'heading') {
          return block.level === 2 ? (
            <Heading key={key} className="mt-3 text-button font-bold">
              {block.text}
            </Heading>
          ) : (
            <SubHeading key={key} className="mt-1 font-bold">
              {block.text}
            </SubHeading>
          );
        }
        if (block.type === 'paragraph') {
          return (
            <p key={key}>
              <Inlines content={block.content} isInDialog={isInDialog} />
            </p>
          );
        }
        return (
          <ul key={key} className="flex list-disc flex-col gap-1.5 pl-5">
            {block.items.map((item) => (
              <li key={item.map((part) => part.text).join('')}>
                <Inlines content={item} isInDialog={isInDialog} />
              </li>
            ))}
          </ul>
        );
      })}
    </div>
  );
}

function Inlines({ content, isInDialog }: { content: LegalInline[]; isInDialog: boolean }) {
  return content.map((part) => {
    if (part.type === 'text') return part.text;
    if (part.href.startsWith('/') && !isInDialog) {
      return (
        <Link key={part.href} to={part.href} className={LINK_CLASS}>
          {part.text}
        </Link>
      );
    }
    return (
      <a
        key={part.href}
        href={part.href}
        target="_blank"
        rel="noopener noreferrer"
        className={LINK_CLASS}
      >
        {part.text}
      </a>
    );
  });
}
