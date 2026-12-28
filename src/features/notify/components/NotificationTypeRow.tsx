import { type ReactNode, useId } from 'react';

import { Card } from '@/components/Card';
import { Checkbox } from '@/components/Checkbox';
import { LockIcon } from '@/components/icons/LockIcon';
import { Switch } from '@/components/Switch';
import { zhTW } from '@/locales/zh-TW';
import type { NotificationChannel } from '@/types/enums';

type NotificationTypeRowProps = {
  title: string;
  description: string;
  // 超過一個管道時，總開關之外每個管道一個勾選框
  channels: readonly NotificationChannel[];
  enabledChannels: readonly NotificationChannel[];
  // 固定開啟、不可關閉的原因
  lockedNote?: string;
  onChange?: (enabledChannels: NotificationChannel[]) => void;
  // 卡片下半部的額外設定（例如運動提醒的星期與時間）
  children?: ReactNode;
};

// Penpot「#27 通知」通知設定的類型卡片
export function NotificationTypeRow({
  title,
  description,
  channels,
  enabledChannels,
  lockedNote,
  onChange,
  children,
}: NotificationTypeRowProps) {
  const titleId = useId();
  const isLocked = lockedNote !== undefined;

  return (
    <Card className="h-full max-w-none *:h-full [&>div]:border-transparent">
      <fieldset aria-labelledby={titleId} className="flex flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 id={titleId} className="text-body font-bold">
              {title}
            </h3>
            <p className="text-small text-muted">{description}</p>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            {isLocked && <LockIcon className="size-5 text-muted" />}
            {/* 名稱只給螢幕閱讀器，畫面上由卡片標題表達 */}
            <div
              className={`[&_label]:sr-only ${isLocked ? 'opacity-45 [&_button]:border-primary! [&_button]:bg-green!' : ''}`}
            >
              <Switch
                label={title}
                isChecked={enabledChannels.length > 0}
                disabled={isLocked}
                onChange={(isOn) => onChange?.(isOn ? [...channels] : [])}
              />
            </div>
          </div>
        </div>
        {isLocked ? (
          <p className="flex items-center gap-1.5 text-small text-muted">
            <LockIcon className="size-4" />
            {lockedNote}
          </p>
        ) : channels.length > 1 ? (
          <div className="flex flex-wrap gap-6 pt-1">
            {channels.map((channel) => (
              <Checkbox
                key={channel}
                label={zhTW.notify.channels[channel]}
                checked={enabledChannels.includes(channel)}
                onChange={(event) => {
                  const isOn = event.target.checked;
                  onChange?.(
                    channels.filter((c) => (c === channel ? isOn : enabledChannels.includes(c))),
                  );
                }}
              />
            ))}
          </div>
        ) : (
          <p className="text-small text-muted">
            {zhTW.notify.channelLine(channels.map((c) => zhTW.notify.channels[c]).join('、'))}
          </p>
        )}
        {children}
      </fieldset>
    </Card>
  );
}
