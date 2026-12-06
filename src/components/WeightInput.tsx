import { useState, type ComponentProps } from 'react';

import { kgToLb, lbToKg } from '@/lib/units';
import { zhTW } from '@/locales/zh-TW';
import type { UnitSystem } from '@/types/user';

import { TextField } from './TextField';

type WeightInputProps = Omit<
  ComponentProps<typeof TextField>,
  'label' | 'value' | 'defaultValue' | 'onChange' | 'type'
> & {
  unitSystem: UnitSystem;
  // 一律是 kg；沒填時為 undefined，無法解析時為 NaN，交給表單驗證顯示錯誤
  valueKg: number | undefined;
  onChangeKg: (weightKg: number | undefined) => void;
};

// profiles.weight_kg 存到小數 1 位
function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}

function toDisplayText(weightKg: number | undefined, unitSystem: UnitSystem): string {
  if (weightKg === undefined || Number.isNaN(weightKg)) return '';
  const value = unitSystem === 'imperial' ? roundToTenth(kgToLb(weightKg)) : weightKg;
  return String(value);
}

function toKg(text: string, unitSystem: UnitSystem): number | undefined {
  if (text.trim() === '') return undefined;
  const value = Number(text);
  if (Number.isNaN(value)) return Number.NaN;
  return roundToTenth(unitSystem === 'imperial' ? lbToKg(value) : value);
}

// 體重輸入：依單位顯示 kg 或 lb，回傳值一律換回 kg（FR-PROF-01、04）
export function WeightInput({ unitSystem, valueKg, onChangeKg, ...props }: WeightInputProps) {
  const [text, setText] = useState(() => toDisplayText(valueKg, unitSystem));
  const [synced, setSynced] = useState({ valueKg, unitSystem });

  // 外部改了值或單位時，重新換算顯示文字；使用者正在輸入的同一個值不覆蓋，避免把「68.」改成「68」
  if (synced.valueKg !== valueKg || synced.unitSystem !== unitSystem) {
    setSynced({ valueKg, unitSystem });
    const isSameValue = Object.is(toKg(text, unitSystem), valueKg);
    if (synced.unitSystem !== unitSystem || !isSameValue) {
      setText(toDisplayText(valueKg, unitSystem));
    }
  }

  const unit = unitSystem === 'imperial' ? zhTW.units.lb : zhTW.units.kg;

  return (
    <TextField
      {...props}
      label={zhTW.user.fields.weight(unit)}
      type="number"
      inputMode="decimal"
      step="0.1"
      value={text}
      onChange={(event) => {
        setText(event.target.value);
        onChangeKg(toKg(event.target.value, unitSystem));
      }}
    />
  );
}
