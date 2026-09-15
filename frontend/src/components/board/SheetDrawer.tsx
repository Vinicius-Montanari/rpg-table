import { findFieldSlot, keyForIndex, pinToFirstFree } from '../../hotbar/model';
import { canEditHotbar } from '../../hotbar/turnLock';
import { useHotbarStore } from '../../hotbar/useHotbarStore';
import { useTurnContext } from '../../hotbar/useTurnContext';
import type { Campaign } from '../../types';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { sheetSystemLabel } from '@/lib/sheetLabels';
import { SheetEditorBody, type SheetHotbarProps } from '../sheets/SheetEditorBody';
import { useSheetEditor } from '../sheets/useSheetEditor';
import { Drawer } from './Drawer';
import { useActionRunner } from './useActionRunner';

export function SheetDrawer({ campaign, sheetId }: { campaign: Campaign; sheetId: string }) {
  const editor = useSheetEditor(sheetId, 'board', campaign.id);
  const { sheet, dirty, saving } = editor;
  const ownSheetId = useHotbarStore((s) => s.sheetId);
  const hotbar = useHotbarStore((s) => s.hotbar);
  const run = useActionRunner(campaign.id);
  const canEdit = canEditHotbar(useTurnContext(campaign));

  const hotbarProps: SheetHotbarProps | undefined =
    sheetId === ownSheetId
      ? {
          canEdit,
          pinnedKey: (fieldId) => {
            const at = findFieldSlot(hotbar, fieldId);
            return at ? `${at.page + 1}·${keyForIndex(at.index)}` : null;
          },
          onPin: (field) => {
            const { hotbar: next, index } = pinToFirstFree(useHotbarStore.getState().hotbar, { type: 'field', fieldId: field.id });
            if (index === null) {
              toast.error('Esta página da barra está cheia. Troque de página ou libere um espaço.');
              return;
            }
            useHotbarStore.getState().update(() => next);
            toast.success(`${field.label} na tecla ${keyForIndex(index)}`);
          },
          onUse: (field) => void run({ type: 'field', fieldId: field.id }),
        }
      : undefined;

  return (
    <Drawer
      title={sheet?.name ?? 'Ficha'}
      description={sheet ? sheetSystemLabel(sheet) : 'Carregando…'}
      actions={
        <Button size="sm" onClick={editor.save} disabled={!sheet || saving || !dirty}>
          {saving ? 'Salvando…' : dirty ? 'Salvar' : 'Salvo'}
        </Button>
      }
    >
      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
        <SheetEditorBody editor={editor} compact hotbar={hotbarProps} />
      </div>
    </Drawer>
  );
}
