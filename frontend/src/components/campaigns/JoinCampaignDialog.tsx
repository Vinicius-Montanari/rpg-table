import { useState, type FormEvent } from 'react';
import { joinCampaign } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';

export function JoinCampaignDialog({ open, onOpenChange, onJoined }: { open: boolean; onOpenChange: (open: boolean) => void; onJoined: () => void }) {
  const token = useAuthStore((s) => s.token)!;
  const [code, setCode] = useState('');
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const { campaign } = await joinCampaign(token, code.trim().toUpperCase());
      toast.success(`Você entrou em ${campaign.name}`);
      setCode('');
      onOpenChange(false);
      onJoined();
    } catch (err) {
      toast.error(errorMessage(err, 'Não foi possível entrar. Confira o código com o mestre.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Entrar com código</DialogTitle>
            <DialogDescription>Use o código de convite que o mestre compartilhou.</DialogDescription>
          </DialogHeader>
          <Field id="join-code" label="Código de convite">
            <Input id="join-code" autoFocus className="font-num" value={code} onChange={(e) => setCode(e.target.value)} placeholder="ABCD2345" maxLength={10} />
          </Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving || !code.trim()}>
              {saving ? 'Entrando…' : 'Entrar na campanha'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
