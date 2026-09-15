import { useEffect, useState, type FormEvent } from 'react';
import { createSheet } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import type { SheetTemplateInfo } from '../../types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: SheetTemplateInfo[];
  onCreated: (sheetId: string) => void;
}

export function NewSheetDialog({ open, onOpenChange, templates, onCreated }: Props) {
  const token = useAuthStore((s) => s.token)!;
  const [name, setName] = useState('');
  const [templateKey, setTemplateKey] = useState('dnd5e');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (templates.length && !templates.some((t) => t.key === templateKey)) setTemplateKey(templates[0].key);
  }, [templates, templateKey]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await createSheet(token, { name: name.trim(), templateKey });
      setName('');
      onOpenChange(false);
      onCreated(res.sheet._id);
    } catch (err) {
      toast.error(errorMessage(err, 'Não foi possível criar a ficha.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Nova ficha</DialogTitle>
            <DialogDescription>Começa em branco, com as seções do modelo escolhido.</DialogDescription>
          </DialogHeader>
          <Field id="sheet-name" label="Nome do personagem">
            <Input id="sheet-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Lyra Venhart" />
          </Field>
          <Field id="sheet-template" label="Modelo">
            <Select value={templateKey} onValueChange={setTemplateKey}>
              <SelectTrigger id="sheet-template">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {templates.map((t) => (
                  <SelectItem key={t.key} value={t.key}>
                    {t.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || !name.trim()}>
              {saving ? 'Criando…' : 'Criar ficha'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
