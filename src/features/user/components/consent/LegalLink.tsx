import { useState } from 'react';

import { zhTW } from '@/locales/zh-TW';
import type { LegalDocument } from '@/types/legal';

import { LegalDialog } from './LegalDialog';

type LegalLinkProps = {
  document: LegalDocument;
  className?: string;
};

// 條款名稱，按下以彈窗開啟內容；註冊、同意畫面與設定共用
export function LegalLink({ document, className = '' }: LegalLinkProps) {
  const [isOpen, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={`focus-ring cursor-pointer rounded-sm font-bold underline underline-offset-4 ${className}`}
      >
        {zhTW.legal.names[document]}
      </button>
      {isOpen && <LegalDialog document={document} onClose={() => setOpen(false)} />}
    </>
  );
}
