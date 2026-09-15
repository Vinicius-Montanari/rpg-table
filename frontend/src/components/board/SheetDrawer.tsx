import type { Campaign } from '../../types';
import { Button } from '@/components/ui/button';
import { sheetSystemLabel } from '@/lib/sheetLabels';
import { SheetEditorBody } from '../sheets/SheetEditorBody';
import { useSheetEditor } from '../sheets/useSheetEditor';
import { Drawer } from './Drawer';

export function SheetDrawer({ campaign, sheetId }: { campaign: Campaign; sheetId: string }) {
  const editor = useSheetEditor(sheetId, 'board', campaign.id);
  const { sheet, dirty, saving } = editor;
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
        <SheetEditorBody editor={editor} compact />
      </div>
    </Drawer>
  );
}
