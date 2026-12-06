import { zhTW } from '@/locales/zh-TW';
import { UNIT_SYSTEMS, type UnitSystem } from '@/types/user';

import { RadioGroup } from './RadioGroup';

type UnitToggleProps = {
  value: UnitSystem;
  onChange: (unitSystem: UnitSystem) => void;
  disabled?: boolean;
};

const OPTIONS = UNIT_SYSTEMS.map((unitSystem) => ({
  value: unitSystem,
  label: zhTW.unitSystem[unitSystem],
}));

// 公制／英制切換（FR-PROF-04）
export function UnitToggle({ value, onChange, disabled }: UnitToggleProps) {
  return (
    <RadioGroup
      label={zhTW.user.fields.unitSystem}
      options={OPTIONS}
      value={value}
      onChange={onChange}
      disabled={disabled}
    />
  );
}
