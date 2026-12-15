import { useRef, useState } from 'react';

import { FieldError } from '@/components/FieldError';
import { zhTW } from '@/locales/zh-TW';

import { ACCEPT, type ImportSource } from '../parseActivityFile';

type SourceFileButtonProps = {
  source: ImportSource;
  onFile: (file: File) => void;
  error?: string;
};

// 資料來源不是手動輸入時的選檔按鈕
export function SourceFileButton({ source, onFile, error }: SourceFileButtonProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState('');

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="focus-ring press-bounce inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-2 border-primary bg-surface px-5 text-body font-bold"
        >
          {zhTW.record.chooseFile}
        </button>
        <span aria-live="polite" className="min-w-0 truncate text-small text-muted">
          {fileName}
        </span>
        <input
          ref={inputRef}
          data-testid="source-file"
          type="file"
          accept={ACCEPT[source]}
          tabIndex={-1}
          aria-hidden="true"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            setFileName(file.name);
            onFile(file);
            // 清掉選取值，同一個檔案可以再選一次
            event.target.value = '';
          }}
        />
      </div>
      {error && <FieldError role="alert" message={error} className="mt-1" />}
    </div>
  );
}
