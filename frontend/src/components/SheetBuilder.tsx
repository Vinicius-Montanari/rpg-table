import { FloppyDisk } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { sheetSystemLabel } from '@/lib/sheetLabels';
import { SheetEditorBody } from './sheets/SheetEditorBody';
import { useSheetEditor, type SheetMode } from './sheets/useSheetEditor';

interface Props {
  sheetId: string;
  mode: SheetMode;
  campaignId?: string;
  onClose: () => void;
}

/** Ficha em diálogo, usada na biblioteca de fichas. */
export function SheetBuilder({ sheetId, mode, campaignId, onClose }: Props) {
  const editor = useSheetEditor(sheetId, mode, campaignId);
  const { sheet, dirty, saving } = editor;

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[calc(100dvh-2rem)] max-w-3xl flex-col gap-0 overflow-hidden rounded-2xl p-0">
        <DialogHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b border-border/60 px-6 py-4 pr-14">
          <div className="min-w-0">
            <DialogTitle className="truncate">{sheet?.name ?? 'Ficha'}</DialogTitle>
            <DialogDescription>{sheet ? sheetSystemLabel(sheet) : 'Carregando…'}</DialogDescription>
          </div>
          <div className="flex shrink-0 gap-2">
            <Button variant="ghost" size="sm" onClick={editor.saveAsTemplate} disabled={!sheet}>
              <FloppyDisk size={16} />
              Salvar como modelo
            </Button>
            <Button size="sm" onClick={editor.save} disabled={!sheet || saving || !dirty}>
              {saving ? 'Salvando…' : dirty ? 'Salvar ficha' : 'Salvo'}
            </Button>
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
          <SheetEditorBody editor={editor} />
        </div>
      </DialogContent>
    </Dialog>
  );
}
