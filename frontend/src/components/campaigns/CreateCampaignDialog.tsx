import { useState, type FormEvent } from 'react';
import { createCampaign } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import type { CampaignSystem, HpVisibility } from '../../types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';
import { HpVisibilityField } from './HpVisibilityField';

export function CreateCampaignDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; onCreated: () => void }) {
  const token = useAuthStore((s) => s.token)!;
  const [name, setName] = useState('');
  const [system, setSystem] = useState<CampaignSystem>('dnd5e');
  const [hpVisibility, setHpVisibility] = useState<HpVisibility>('bar');
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      await createCampaign(token, { name: name.trim(), system, settings: { hpVisibility } });
      toast.success('Campanha criada');
      setName('');
      onOpenChange(false);
      onCreated();
    } catch (err) {
      toast.error(errorMessage(err, 'Não foi possível criar a campanha. Tente de novo.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Nova campanha</DialogTitle>
            <DialogDescription>Você entra como mestre e recebe um código para convidar os jogadores.</DialogDescription>
          </DialogHeader>
          <Field id="campaign-name" label="Nome" hint="Pelo menos 2 caracteres.">
            <Input id="campaign-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="A Cripta de Vhal" />
          </Field>
          <Field id="campaign-system" label="Sistema">
            <Select value={system} onValueChange={(v) => setSystem(v as CampaignSystem)}>
              <SelectTrigger id="campaign-system">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="dnd5e">D&D 5e</SelectItem>
                <SelectItem value="custom">Sistema próprio</SelectItem>
              </SelectContent>
            </Select>
          </Field>
          <HpVisibilityField id="campaign-hp" value={hpVisibility} onChange={setHpVisibility} />
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || name.trim().length < 2}>
              {saving ? 'Criando…' : 'Criar campanha'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
