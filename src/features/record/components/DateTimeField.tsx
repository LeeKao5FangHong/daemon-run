import { useState } from 'react';

import { FieldError } from '@/components/FieldError';
import { CalendarIcon } from '@/components/icons/CalendarIcon';
import { formatDateTime } from '@/lib/formatActivity';

import { DateTimeSheet } from './DateTimeSheet';
import { DetailField } from './DetailField';

type DateTimeFieldProps = {
  label: string;
  value: number;
  // 可選的最晚時間（建立紀錄當下）
  max: number;
  onChange: (value: number) => void;
  error?: string;
};

// 開始／結束時間：點下去從下方升起日期時間選擇（47b）
export function DateTimeField({ label, value, max, onChange, error }: DateTimeFieldProps) {
  const [isOpen, setIsOpen] = useState(false);
  const text = formatDateTime(value);

  return (
    <div className="flex flex-col gap-1">
      <DetailField label={label} required>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={`${label}：${text}`}
          onClick={() => setIsOpen(true)}
          className={`focus-ring press-bounce flex h-11 w-full cursor-pointer items-center justify-between rounded-full bg-surface px-5 text-body font-bold ${error ? 'border-2 border-error' : ''}`}
        >
          {text}
          <CalendarIcon aria-hidden="true" className="size-6" />
        </button>
      </DetailField>
      {error && <FieldError role="alert" message={error} className="mt-1" />}
      {isOpen && (
        <DateTimeSheet
          title={label}
          value={value}
          max={max}
          onCancel={() => setIsOpen(false)}
          onConfirm={(next) => {
            setIsOpen(false);
            onChange(next);
          }}
        />
      )}
    </div>
  );
}
