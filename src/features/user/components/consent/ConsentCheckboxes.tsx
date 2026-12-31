import { Checkbox } from '@/components/Checkbox';
import { zhTW } from '@/locales/zh-TW';
import type { LegalDocument } from '@/types/legal';

import { LegalLink } from './LegalLink';

type ConsentCheckboxesProps = {
  documents: readonly LegalDocument[];
  agreed: readonly LegalDocument[];
  onChange: (agreed: LegalDocument[]) => void;
};

const text = zhTW.legal;

// 條款的勾選，每份各一個、預設不勾；建立角色與同意畫面共用（FR-AUTH-23、FR-CONS-05）
export function ConsentCheckboxes({ documents, agreed, onChange }: ConsentCheckboxesProps) {
  return (
    <fieldset aria-label={text.consentGroup} className="flex w-full flex-col gap-2">
      {documents.map((document) => (
        <div key={document} className="flex items-center gap-1">
          <Checkbox
            label={text.agreePrefix}
            // 名稱在旁邊的按鈕上，勾選框要自己說明同意的是哪一份
            aria-label={text.agreeTo(text.names[document])}
            checked={agreed.includes(document)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...agreed, document]
                  : agreed.filter((item) => item !== document),
              )
            }
          />
          <LegalLink document={document} className="text-body" />
        </div>
      ))}
    </fieldset>
  );
}
