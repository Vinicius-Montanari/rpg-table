import { useEffect, useState } from 'react';
import { ArrowLeft, Crown, Plus, Skull } from '@phosphor-icons/react';
import { createMonster, listMonsters } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import type { Campaign, Monster, MonsterKind } from '../types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from '@/components/ui/sonner';
import { askText } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { MonsterEditor } from './bestiary/MonsterEditor';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function BestiaryPanel({ campaign, onBack }: { campaign: Campaign; onBack: () => void }) {
  const token = useAuthStore((s) => s.token)!;
  const [monsters, setMonsters] = useState<Monster[] | null>(null);
  const [selected, setSelected] = useState<Monster | null>(null);

  async function refresh() {
    try {
      setMonsters((await listMonsters(token, campaign.id)).monsters);
    } catch (err) {
      setMonsters([]);
      toast.error(errorMessage(err, 'Não foi possível carregar o bestiário.'));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function add(kind: MonsterKind) {
    const name = await askText({
      title: kind === 'boss' ? 'Novo boss' : 'Novo monstro',
      label: 'Nome',
      placeholder: kind === 'boss' ? 'Bugbear chefe' : 'Goblin',
      confirmLabel: 'Criar',
    });
    if (!name) return;
    try {
      const res = await createMonster(token, campaign.id, { name, kind });
      await refresh();
      setSelected(res.monster);
    } catch (err) {
      toast.error(errorMessage(err, 'Não foi possível criar a criatura.'));
    }
  }

  return (
    <div>
      <PageHeader
        leading={
          <Button variant="ghost" size="sm" className="-ml-3" onClick={onBack}>
            <ArrowLeft size={16} />
            Campanhas
          </Button>
        }
        title="Bestiário"
        description={campaign.name}
        actions={
          <>
            <Button variant="outline" onClick={() => add('monster')}>
              <Plus size={16} />
              Novo monstro
            </Button>
            <Button onClick={() => add('boss')}>
              <Crown size={16} />
              Novo boss
            </Button>
          </>
        }
      />

      {monsters === null ? (
        <p className="text-sm text-muted-foreground">Carregando bestiário…</p>
      ) : monsters.length === 0 ? (
        <EmptyState
          icon={Skull}
          title="Nenhuma criatura ainda"
          description="Monstros e bosses criados aqui ficam prontos para colocar no mapa durante a sessão."
          actionLabel="Novo monstro"
          onAction={() => add('monster')}
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {monsters.map((m) => (
            <button
              key={m._id}
              type="button"
              onClick={() => setSelected(m)}
              className="flex items-center gap-3 rounded-2xl border border-border/60 bg-card p-4 text-left transition-colors hover:border-primary/35"
            >
              <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-muted-foreground">
                {m.imageUrl ? <img src={m.imageUrl} alt="" className="h-full w-full object-cover" /> : <Skull size={22} />}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold">{m.name}</span>
                <span className="font-num text-xs text-muted-foreground">
                  {count(m.attacks.length, 'ataque', 'ataques')} · {count(m.spells.length, 'magia', 'magias')}
                </span>
              </span>
              <Badge variant={m.kind === 'boss' ? 'default' : 'neutral'}>{m.kind === 'boss' ? 'Boss' : 'Monstro'}</Badge>
            </button>
          ))}
        </div>
      )}

      {selected && (
        <MonsterEditor
          key={selected._id}
          campaign={campaign}
          monster={selected}
          onClose={() => setSelected(null)}
          onSaved={() => void refresh()}
          onDeleted={() => {
            setSelected(null);
            void refresh();
          }}
        />
      )}
    </div>
  );
}
