import { useState, type FormEvent } from 'react';
import { FORMULA_REGEX } from '../../hotbar/actions';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSave: (slot: { type: 'macro'; label: string; formula: string }) => void;
}

export function MacroDialog({ open, onOpenChange, onSave }: Props) {
  const [label, setLabel] = useState('');
  const [formula, setFormula] = useState('');
  const clean = formula.replace(/\s/g, '');
  const formulaOk = FORMULA_REGEX.test(clean);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!label.trim() || !formulaOk) return;
    onSave({ type: 'macro', label: label.trim().slice(0, 40), formula: clean });
    setLabel('');
    setFormula('');
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Rolagem livre</DialogTitle>
            <DialogDescription>Para o que a ficha não tem, como o dano extra de um ataque furtivo.</DialogDescription>
          </DialogHeader>
          <Field id="macro-label" label="Nome">
            <Input id="macro-label" autoFocus maxLength={40} value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Ataque furtivo" />
          </Field>
          <Field id="macro-formula" label="Fórmula" hint="Formato 2d6+3. Para vantagem, 2d20kh1+5.">
            <Input id="macro-formula" className="font-num" aria-invalid={formula !== '' && !formulaOk} value={formula} onChange={(e) => setFormula(e.target.value)} placeholder="2d6" />
          </Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!label.trim() || !formulaOk}>
              Colocar na barra
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
