import { useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { Plus, Skull, Trash, UploadSimple, X } from '@phosphor-icons/react';
import { deleteMonster, updateMonster, uploadCampaignImage } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import type { Campaign, LabelValue, Monster } from '../../types';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/sonner';
import { askConfirm } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';

interface Props {
  campaign: Campaign;
  monster: Monster;
  onClose: () => void;
  onSaved: () => void;
  onDeleted: () => void;
}

export function MonsterEditor({ campaign, monster, onClose, onSaved, onDeleted }: Props) {
  const token = useAuthStore((s) => s.token)!;
  const [m, setM] = useState<Monster>(monster);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function set<K extends keyof Monster>(key: K, value: Monster[K]) {
    setM((prev) => ({ ...prev, [key]: value }));
  }

  async function save() {
    setSaving(true);
    try {
      const res = await updateMonster(token, campaign.id, m._id, {
        name: m.name,
        kind: m.kind,
        imageUrl: m.imageUrl,
        stats: m.stats,
        spells: m.spells,
        attacks: m.attacks,
        customFields: m.customFields,
      });
      setM(res.monster);
      toast.success('Criatura salva');
      onSaved();
    } catch (err) {
      toast.error(errorMessage(err, 'Não foi possível salvar a criatura.'));
    } finally {
      setSaving(false);
    }
  }

  async function onImage(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { url } = await uploadCampaignImage(token, campaign.id, file);
      set('imageUrl', url);
    } catch (err) {
      toast.error(errorMessage(err, 'Falha no envio da imagem. Use PNG, JPG ou WebP.'));
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function remove() {
    const ok = await askConfirm({
      title: `Excluir ${m.name}?`,
      description: 'A criatura sai do bestiário desta campanha. Tokens já colocados no mapa continuam lá.',
      confirmLabel: 'Excluir',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteMonster(token, campaign.id, m._id);
      toast.success('Criatura excluída');
      onDeleted();
    } catch (err) {
      toast.error(errorMessage(err, 'Não foi possível excluir a criatura.'));
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="border-b border-border/60 px-6 py-5">
          <DialogTitle>Editar criatura</DialogTitle>
          <DialogDescription>{campaign.name}</DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <div className="flex flex-wrap gap-4">
            <div className="flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-muted text-muted-foreground">
              {m.imageUrl ? <img src={m.imageUrl} alt="" className="h-full w-full object-cover" /> : <Skull size={36} />}
            </div>
            <div className="grid min-w-60 flex-1 gap-3 sm:grid-cols-2">
              <Field id="monster-name" label="Nome">
                <Input id="monster-name" value={m.name} onChange={(e) => set('name', e.target.value)} />
              </Field>
              <Field id="monster-kind" label="Tipo">
                <Select value={m.kind} onValueChange={(v) => set('kind', v as Monster['kind'])}>
                  <SelectTrigger id="monster-kind">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="monster">Monstro</SelectItem>
                    <SelectItem value="boss">Boss</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <div className="sm:col-span-2">
                <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                  <UploadSimple size={16} />
                  {uploading ? 'Enviando…' : 'Enviar imagem'}
                </Button>
                <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={onImage} />
              </div>
            </div>
          </div>

          <Group title="Status" description="CA, PV, deslocamento e o que mais o mestre precisar à mão.">
            <PairRows rows={m.stats} onChange={(rows) => set('stats', rows)} placeholders={['Status', 'Valor']} addLabel="Adicionar status" />
          </Group>
          <Group title="Ataques" description="Bônus no formato +4 e dano no formato 1d6+2.">
            <ObjectRows
              rows={m.attacks}
              cols={[
                { key: 'name', ph: 'Nome' },
                { key: 'bonus', ph: 'Bônus' },
                { key: 'damage', ph: 'Dano' },
                { key: 'notes', ph: 'Observação' },
              ]}
              onChange={(rows) => set('attacks', rows)}
              addLabel="Adicionar ataque"
            />
          </Group>
          <Group title="Magias">
            <ObjectRows
              rows={m.spells}
              cols={[
                { key: 'name', ph: 'Nome' },
                { key: 'description', ph: 'Descrição' },
              ]}
              onChange={(rows) => set('spells', rows)}
              addLabel="Adicionar magia"
            />
          </Group>
          <Group title="Campos personalizados">
            <PairRows rows={m.customFields} onChange={(rows) => set('customFields', rows)} placeholders={['Campo', 'Valor']} addLabel="Adicionar campo" />
          </Group>
        </div>

        <DialogFooter className="gap-2 border-t border-border/60 px-6 py-4 sm:justify-between">
          <Button type="button" variant="ghost" className="text-destructive hover:text-destructive" onClick={remove}>
            <Trash size={16} />
            Excluir
          </Button>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={onClose}>
              Fechar
            </Button>
            <Button type="button" onClick={save} disabled={saving}>
              {saving ? 'Salvando…' : 'Salvar'}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Group({ title, description, children }: { title: string; description?: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-border/60 p-4">
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function RemoveRow({ onClick }: { onClick: () => void }) {
  return (
    <Button type="button" variant="ghost" size="icon" aria-label="Remover linha" className="shrink-0 text-muted-foreground hover:text-destructive" onClick={onClick}>
      <X size={16} />
    </Button>
  );
}

function PairRows({ rows, onChange, placeholders, addLabel }: { rows: LabelValue[]; onChange: (rows: LabelValue[]) => void; placeholders: [string, string]; addLabel: string }) {
  return (
    <div className="flex flex-col gap-2">
      {rows.map((r, i) => (
        <div key={i} className="flex gap-2">
          <Input aria-label={placeholders[0]} placeholder={placeholders[0]} value={r.label} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
          <Input aria-label={placeholders[1]} placeholder={placeholders[1]} value={String(r.value)} onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)))} />
          <RemoveRow onClick={() => onChange(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => onChange([...rows, { label: '', value: '' }])}>
        <Plus size={16} />
        {addLabel}
      </Button>
    </div>
  );
}

function ObjectRows<T extends object>({ rows, cols, onChange, addLabel }: { rows: T[]; cols: { key: keyof T & string; ph: string }[]; onChange: (rows: T[]) => void; addLabel: string }) {
  const blank = () => Object.fromEntries(cols.map((c) => [c.key, ''])) as T;
  return (
    <div className="flex flex-col gap-2">
      {rows.map((row, i) => (
        <div key={i} className="flex gap-2">
          {cols.map((c) => (
            <Input
              key={c.key}
              aria-label={c.ph}
              placeholder={c.ph}
              value={String((row as Record<string, unknown>)[c.key] ?? '')}
              onChange={(e) => onChange(rows.map((x, j) => (j === i ? { ...x, [c.key]: e.target.value } : x)))}
            />
          ))}
          <RemoveRow onClick={() => onChange(rows.filter((_, j) => j !== i))} />
        </div>
      ))}
      <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => onChange([...rows, blank()])}>
        <Plus size={16} />
        {addLabel}
      </Button>
    </div>
  );
}
