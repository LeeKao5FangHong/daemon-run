import { zhTW } from '@/locales/zh-TW';

import type { Tag } from '../types';
import { CreateTagButton } from './CreateTagButton';
import { TagList } from './TagList';

type TagSectionsProps = {
  // 使用者全部的標籤（已依最近使用排序）
  tags: Tag[];
  // 輸入的文字（已去掉開頭的 #）；空字串代表還沒輸入
  word: string;
  // 輸入的名稱還不存在時要建立的名稱
  createName: string | null;
  onPick: (tag: Tag) => void;
  onDeleted?: (name: string) => void;
  onCreated: (tag: Tag) => void;
  // 每個分區的外距
  sectionClass?: string;
};

const LABEL_CLASS = 'mb-1.5 text-small font-bold text-muted';

// 標籤列表的分區：還沒輸入是「最近標籤」；輸入後，查不到的名稱放在「未查詢到此標籤」，
// 有符合的既有標籤才出現「相關標籤」
export function TagSections({
  tags,
  word,
  createName,
  onPick,
  onDeleted,
  onCreated,
  sectionClass = '',
}: TagSectionsProps) {
  const copy = zhTW.record;
  const lower = word.toLowerCase();
  const matched = lower ? tags.filter((tag) => tag.name.toLowerCase().includes(lower)) : tags;

  return (
    <>
      {createName && (
        <section className={sectionClass}>
          <h2 className={LABEL_CLASS}>{copy.tagNotFound}</h2>
          <CreateTagButton name={createName} onCreated={onCreated} />
        </section>
      )}
      {matched.length > 0 && (
        <section className={sectionClass}>
          <h2 className={LABEL_CLASS}>{word ? copy.tagRelated : copy.tagPickerAll}</h2>
          <TagList tags={matched} onPick={onPick} onDeleted={onDeleted} />
        </section>
      )}
    </>
  );
}
