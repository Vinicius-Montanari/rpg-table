import type { HpVisibility } from '../../types';
import { Field } from '@/components/ui/field';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export const HP_VISIBILITY_OPTIONS: { value: HpVisibility; label: string; hint: string }[] = [
  { value: 'bar', label: 'Só a barra', hint: 'Jogadores veem a barra de PV dos outros, sem o número.' },
  { value: 'numbers', label: 'Números para todos', hint: 'Todos veem o PV exato de todos os personagens.' },
  { value: 'hidden', label: 'Só o mestre', hint: 'Jogadores não veem nada do PV dos outros.' },
];

export function HpVisibilityField({ id, value, onChange }: { id: string; value: HpVisibility; onChange: (v: HpVisibility) => void }) {
  const hint = HP_VISIBILITY_OPTIONS.find((o) => o.value === value)?.hint;
  return (
    <Field id={id} label="PV dos outros personagens" hint={hint}>
      <Select value={value} onValueChange={(v) => onChange(v as HpVisibility)}>
        <SelectTrigger id={id}>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {HP_VISIBILITY_OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
