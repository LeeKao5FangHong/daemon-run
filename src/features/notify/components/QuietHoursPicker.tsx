import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';

import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SectionTitle } from '@/components/SectionTitle';
import { zhTW } from '@/locales/zh-TW';

const text = zhTW.notify;
const DEFAULTS = { quietStart: '22:00', quietEnd: '08:00' };
const HOURS = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, '0')}:00`);
// 每列高度，需與下方的 h-10 一致
const ROW_PX = 40;

type QuietHours = { quietStart: string; quietEnd: string };

type QuietHoursPickerProps = {
  quietStart: string | null;
  quietEnd: string | null;
  onChange: (value: QuietHours) => void;
};

// Penpot 27-03a/b、27-D03b：卡片點開後，手機是底部面板、桌機是置中視窗
export function QuietHoursPicker({ quietStart, quietEnd, onChange }: QuietHoursPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const current = {
    quietStart: quietStart ?? DEFAULTS.quietStart,
    quietEnd: quietEnd ?? DEFAULTS.quietEnd,
  };

  return (
    <section className="flex flex-col gap-3">
      <SectionTitle as="h2" isMobileOnly className="text-small font-bold">
        {text.quietHours}
      </SectionTitle>
      <Card onClick={() => setIsOpen(true)} className="max-w-none [&>button]:border-transparent">
        <span className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-body font-bold">{text.quietHours}</span>
          <span className="text-body font-bold">
            {quietStart && quietEnd ? `${quietStart} – ${quietEnd}` : text.quietOff} ›
          </span>
        </span>
        <span className="text-small text-muted">{text.quietHoursDescription}</span>
      </Card>
      {isOpen && (
        <QuietHoursDialog
          initial={current}
          onCancel={() => setIsOpen(false)}
          onConfirm={(next) => {
            setIsOpen(false);
            onChange(next);
          }}
        />
      )}
    </section>
  );
}

type QuietHoursDialogProps = {
  initial: QuietHours;
  onCancel: () => void;
  onConfirm: (value: QuietHours) => void;
};

function QuietHoursDialog({ initial, onCancel, onConfirm }: QuietHoursDialogProps) {
  const [value, setValue] = useState(initial);
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onCancel();
      }}
      className="m-0 mt-auto w-full max-w-none rounded-t-dialog bg-surface p-6 text-center text-primary shadow-dialog backdrop:bg-overlay/45 lg:m-auto lg:w-105 lg:rounded-dialog"
    >
      <h2 id={titleId} className="text-title">
        {text.quietHours}
      </h2>
      <p className="text-small text-muted">{text.quietHoursSheetDescription}</p>
      <div className="mt-4 flex gap-4">
        <TimeWheel
          label={text.quietStart}
          value={value.quietStart}
          onChange={(quietStart) => setValue((old) => ({ ...old, quietStart }))}
        />
        <TimeWheel
          label={text.quietEnd}
          value={value.quietEnd}
          onChange={(quietEnd) => setValue((old) => ({ ...old, quietEnd }))}
        />
      </div>
      <div className="mt-5 flex gap-3">
        <Button variant="white" onClick={onCancel}>
          {text.cancel}
        </Button>
        <Button onClick={() => onConfirm(value)}>{text.confirm}</Button>
      </div>
    </dialog>
  );
}

type TimeWheelProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
};

// 滾輪：捲到中間那一格就是選取值；用原生 radio，點擊與方向鍵也能選
function TimeWheel({ label, value, onChange }: TimeWheelProps) {
  const name = useId();
  const ref = useRef<HTMLDivElement>(null);
  // 目前值不是整點時也要能顯示
  const options = HOURS.includes(value) ? HOURS : [...HOURS, value].toSorted();
  const index = options.indexOf(value);

  // 要用 useEffect：面板 showModal 之後才有版面，更早設定捲動位置不會生效
  useEffect(() => {
    const list = ref.current;
    if (list && Math.round(list.scrollTop / ROW_PX) !== index) list.scrollTop = index * ROW_PX;
  }, [index]);

  return (
    <fieldset className="min-w-0 flex-1">
      <legend className="w-full pb-2 text-small font-bold">{label}</legend>
      <div
        ref={ref}
        onScroll={(event) => {
          const next = options[Math.round(event.currentTarget.scrollTop / ROW_PX)];
          if (next && next !== value) onChange(next);
        }}
        // 高 200 px 顯示五列，上下留兩列讓頭尾能捲到中間
        className="h-50 snap-y snap-mandatory [scrollbar-width:none] overflow-y-auto rounded-card border-2 border-primary px-2 py-20"
      >
        {options.map((time) => (
          <label
            key={time}
            // relative：讓 sr-only 的 radio 以這一列為定位基準，否則會以 dialog 為基準撐開面板高度
            className={`relative flex h-10 shrink-0 cursor-pointer snap-center items-center justify-center rounded-input border-2 has-focus-visible:outline-3 has-focus-visible:outline-primary ${time === value ? 'border-green bg-lime/40 text-body font-bold' : 'border-transparent text-body text-muted'}`}
          >
            <input
              type="radio"
              name={name}
              value={time}
              checked={time === value}
              onChange={() => onChange(time)}
              className="sr-only"
            />
            {time}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
