import { useEffect, useState, type FormEvent } from 'react';
import { updateCampaignSettings } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import type { Campaign, CampaignSettings, HpVisibility } from '../../types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';
import { HpVisibilityField } from '../campaigns/HpVisibilityField';

interface Props {
  campaign: Campaign;
  settings: CampaignSettings | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: (settings: CampaignSettings) => void;
}

export function CampaignSettingsDialog({ campaign, settings, open, onOpenChange, onSaved }: Props) {
  const token = useAuthStore((s) => s.token)!;
  const [value, setValue] = useState<HpVisibility>(settings?.hpVisibility ?? 'bar');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) setValue(settings?.hpVisibility ?? 'bar');
  }, [open, settings]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const { campaign: saved } = await updateCampaignSettings(token, campaign.id, { hpVisibility: value });
      onSaved(saved.settings ?? {});
      toast.success('Configuração da mesa salva');
      onOpenChange(false);
    } catch (err) {
      toast.error(errorMessage(err, 'Não foi possível salvar a configuração.'));
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Configurar mesa</DialogTitle>
            <DialogDescription>{campaign.name}</DialogDescription>
          </DialogHeader>
          <HpVisibilityField id="settings-hp" value={value} onChange={setValue} />
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
