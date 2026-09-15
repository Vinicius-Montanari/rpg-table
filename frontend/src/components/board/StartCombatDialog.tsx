import { useEffect, useState, type FormEvent } from 'react';
import { emitCombatStart } from '../../realtime/socket';
import { useBoardStore } from '../../store/useBoardStore';
import type { Campaign } from '../../types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';
import { toast } from '@/components/ui/sonner';

export function StartCombatDialog({ campaign, open, onOpenChange }: { campaign: Campaign; open: boolean; onOpenChange: (open: boolean) => void }) {
  const tokens = useBoardStore((s) => s.tokens);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    if (open) setChosen(new Set(useBoardStore.getState().tokens.map((t) => t.id)));
  }, [open]);

  function toggle(id: string, on: boolean) {
    setChosen((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setStarting(true);
    const result = await emitCombatStart(campaign.id, [...chosen]);
    setStarting(false);
    if (!result.ok) {
      toast.error(result.error ?? 'Não foi possível iniciar o combate.');
      return;
    }
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-2xl">
        <form onSubmit={submit} className="grid gap-5">
          <DialogHeader>
            <DialogTitle>Iniciar combate</DialogTitle>
            <DialogDescription>A iniciativa de cada token é rolada na hora, com o modificador da ficha ou do bestiário.</DialogDescription>
          </DialogHeader>
          <div className="max-h-72 space-y-1 overflow-y-auto">
            {tokens.length === 0 && <p className="text-sm text-muted-foreground">Nenhum token no mapa.</p>}
            {tokens.map((t) => (
              <label key={t.id} className="flex items-center justify-between gap-3 rounded-xl px-2 py-2 hover:bg-foreground/[0.03]">
                <span className="min-w-0 truncate text-sm">
                  {t.name}
                  {t.hidden && <span className="ml-2 text-xs text-muted-foreground">oculto</span>}
                </span>
                <Switch checked={chosen.has(t.id)} onCheckedChange={(v) => toggle(t.id, v)} aria-label={`Incluir ${t.name}`} />
              </label>
            ))}
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={starting || chosen.size === 0}>
              {starting ? 'Rolando iniciativa…' : `Rolar iniciativa (${chosen.size})`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
