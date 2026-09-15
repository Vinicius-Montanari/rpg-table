import { useEffect, useState } from 'react';
import { Plus, Scroll, Sparkle } from '@phosphor-icons/react';
import { deleteSheet, listMySheets, listSheetTemplates } from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import type { CharacterSheet, SheetTemplateInfo } from '../types';
import { PageHeader } from '@/components/layout/PageHeader';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/EmptyState';
import { toast } from '@/components/ui/sonner';
import { askConfirm } from '@/lib/dialogs';
import { errorMessage } from '@/lib/errors';
import { CharacterWizardModal } from './CharacterWizardModal';
import { SheetBuilder } from './SheetBuilder';
import { NewSheetDialog } from './sheets/NewSheetDialog';
import { SheetCard } from './sheets/SheetCard';

export function FichasPanel() {
  const token = useAuthStore((s) => s.token)!;
  const [sheets, setSheets] = useState<CharacterSheet[] | null>(null);
  const [templates, setTemplates] = useState<SheetTemplateInfo[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);

  async function refresh() {
    try {
      const [s, t] = await Promise.all([listMySheets(token), listSheetTemplates(token)]);
      setSheets(s.sheets);
      setTemplates(t.templates);
    } catch (err) {
      setSheets([]);
      toast.error(errorMessage(err, 'Não foi possível carregar as fichas.'));
    }
  }

  useEffect(() => {
    void refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function remove(sheet: CharacterSheet) {
    const ok = await askConfirm({
      title: `Excluir ${sheet.name}?`,
      description: 'A ficha é apagada de vez, inclusive das campanhas em que estiver.',
      confirmLabel: 'Excluir ficha',
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteSheet(token, sheet._id);
      toast.success('Ficha excluída');
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err, 'Não foi possível excluir a ficha.'));
    }
  }

  return (
    <div>
      <PageHeader
        title="Fichas"
        description="Seus personagens, prontos para levar a qualquer mesa."
        actions={
          <>
            <Button variant="outline" onClick={() => setNewOpen(true)}>
              <Plus size={16} />
              Nova ficha
            </Button>
            <Button onClick={() => setWizardOpen(true)}>
              <Sparkle size={16} />
              Assistente D&D 5e
            </Button>
          </>
        }
      />

      {sheets === null ? (
        <p className="text-sm text-muted-foreground">Carregando fichas…</p>
      ) : sheets.length === 0 ? (
        <EmptyState
          icon={Scroll}
          title="Nenhuma ficha ainda"
          description="Crie uma ficha em branco ou use o assistente para montar um personagem de D&D 5e passo a passo."
          actionLabel="Abrir assistente"
          onAction={() => setWizardOpen(true)}
        />
      ) : (
        <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
          {sheets.map((s) => (
            <SheetCard key={s._id} sheet={s} onOpen={() => setOpenId(s._id)} onDelete={() => remove(s)} />
          ))}
        </div>
      )}

      <NewSheetDialog
        open={newOpen}
        onOpenChange={setNewOpen}
        templates={templates}
        onCreated={(sheetId) => {
          void refresh();
          setOpenId(sheetId);
        }}
      />

      {wizardOpen && (
        <CharacterWizardModal
          onClose={() => setWizardOpen(false)}
          onCreated={(sheetId) => {
            void refresh();
            setOpenId(sheetId);
          }}
        />
      )}

      {openId && (
        <SheetBuilder
          sheetId={openId}
          mode="library"
          onClose={() => {
            setOpenId(null);
            void refresh();
          }}
        />
      )}
    </div>
  );
}
