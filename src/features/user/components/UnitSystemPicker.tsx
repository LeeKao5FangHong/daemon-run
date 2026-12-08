import { RadioGroup } from '@/components/RadioGroup';
import { zhTW } from '@/locales/zh-TW';
import { unitSystemSchema, type UnitSystem } from '@/types/enums';

type UnitSystemPickerProps = {
  value: UnitSystem;
  onChange: (unitSystem: UnitSystem) => void;
  disabled?: boolean;
};

const OPTIONS = unitSystemSchema.options.map((unitSystem) => ({
  value: unitSystem,
  label: zhTW.unitSystem[unitSystem],
}));

// 公制／英制選擇（FR-PROF-04）；兩個選項的單選，不是開關，所以不用 Switch
export function UnitSystemPicker({ value, onChange, disabled }: UnitSystemPickerProps) {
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
