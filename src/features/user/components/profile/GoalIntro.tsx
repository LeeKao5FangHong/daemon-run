import { AlertIcon } from '@/components/icons/AlertIcon';

export type GoalIntroText = {
  before: string;
  // 粗體的重點句
  bold: string;
  home: string;
  first: string;
  next: string;
};

// 設定目標面板上方的說明；最後一行前面有驚嘆號，初次設定顯示「立即生效」，之後顯示「每次設定皆…」
export function GoalIntro({ text, isFirst }: { text: GoalIntroText; isFirst: boolean }) {
  return (
    <div className="flex flex-col gap-1 self-start text-small text-muted/60">
      <p>
        {text.before}
        <strong className="text-muted">{text.bold}</strong>
      </p>
      <p>{text.home}</p>
      <p className={`flex items-start gap-1 ${isFirst ? 'font-bold text-muted' : ''}`}>
        <AlertIcon className="mt-0.5 size-4 shrink-0" />
        {isFirst ? text.first : text.next}
      </p>
    </div>
  );
}
