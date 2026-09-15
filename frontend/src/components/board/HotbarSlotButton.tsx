import type { DragEvent } from 'react';
import { Backpack, Barbell, DiceFive, Flask, MagicWand, Plus, Question, Sword, Target, X, type Icon } from '@phosphor-icons/react';
import { describeField } from '../../hotbar/actions';
import { keyForIndex, type HotbarSlot } from '../../hotbar/model';
import type { SheetField } from '../../types';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { FIELD_MIME } from '../sheets/SheetEditorBody';

export const SLOT_MIME = 'application/x-vtt-slot';

const KIND_LABEL: Partial<Record<SheetField['type'], string>> = { attack: 'Ataque', spell: 'Magia', item: 'Item', skill: 'Perícia', attribute: 'Atributo' };

function iconFor(slot: HotbarSlot, field: SheetField | undefined): Icon {
  if (slot.type === 'macro') return DiceFive;
  switch (field?.type) {
    case 'attack':
      return Sword;
    case 'spell':
      return MagicWand;
    case 'item':
      return field.heal ? Flask : Backpack;
    case 'skill':
      return Target;
    case 'attribute':
      return Barbell;
    default:
      return Question;
  }
}

interface Props {
  index: number;
  slot: HotbarSlot | null;
  field: SheetField | undefined;
  editing: boolean;
  canEdit: boolean;
  /** Sem espaço de magia, item acabado ou fórmula inválida. */
  unavailable: boolean;
  onUse: () => void;
  onRemove: () => void;
  onEmpty: () => void;
  onDropField: (fieldId: string) => void;
  onDropSlot: (from: number) => void;
}

export function HotbarSlotButton({ index, slot, field, editing, canEdit, unavailable, onUse, onRemove, onEmpty, onDropField, onDropSlot }: Props) {
  const key = keyForIndex(index);
  const IconCmp = slot ? iconFor(slot, field) : Plus;
  const missing = slot?.type === 'field' && !field;
  const name = slot?.type === 'macro' ? slot.label : field?.label;
  const detail = slot?.type === 'macro' ? slot.formula : field ? describeField(field) : '';
  const kind = slot?.type === 'macro' ? 'Rolagem livre' : field ? KIND_LABEL[field.type] : undefined;

  function onDragOver(e: DragEvent) {
    if (!canEdit) return;
    const types = e.dataTransfer.types;
    if (types.includes(FIELD_MIME) || types.includes(SLOT_MIME)) {
      e.preventDefault();
      e.dataTransfer.dropEffect = types.includes(SLOT_MIME) ? 'move' : 'copy';
    }
  }

  function onDrop(e: DragEvent) {
    if (!canEdit) return;
    e.preventDefault();
    const fieldId = e.dataTransfer.getData(FIELD_MIME);
    const from = e.dataTransfer.getData(SLOT_MIME);
    if (fieldId) onDropField(fieldId);
    else if (from !== '') onDropSlot(Number(from));
  }

  const button = (
    <button
      type="button"
      aria-label={slot ? `${name ?? 'Ação removida da ficha'}, tecla ${key}` : `Espaço ${key} vazio`}
      draggable={editing && canEdit && !!slot}
      onDragStart={(e) => {
        e.dataTransfer.setData(SLOT_MIME, String(index));
        e.dataTransfer.effectAllowed = 'move';
      }}
      onClick={slot ? (editing ? undefined : onUse) : onEmpty}
      className={cn(
        'relative flex h-[52px] w-[52px] items-center justify-center rounded-xl border transition-[transform,background-color,border-color] active:scale-95',
        slot ? 'border-border/70 bg-foreground/[0.04] hover:border-foreground/20 hover:bg-foreground/[0.08]' : 'border-dashed border-border text-muted-foreground hover:text-foreground',
        editing && canEdit && 'border-primary/35',
        (unavailable || missing) && 'opacity-40',
      )}
    >
      <span className="font-num absolute top-0.5 left-1.5 text-[10px] font-medium text-muted-foreground">{key}</span>
      <IconCmp size={slot ? 24 : 16} />
      {field?.type === 'item' && field.quantity != null && (
        <span className="font-num absolute right-1.5 bottom-0.5 text-[10px] font-semibold text-secondary-foreground">×{field.quantity}</span>
      )}
    </button>
  );

  return (
    <div className="relative" onDragOver={onDragOver} onDrop={onDrop}>
      {slot && !editing ? (
        <Tooltip>
          <TooltipTrigger asChild>{button}</TooltipTrigger>
          <TooltipContent side="top" className="max-w-60">
            {kind && <p className="text-[10.5px] text-primary">{kind}</p>}
            <p className="font-semibold">{name ?? 'Ação removida da ficha'}</p>
            {detail && <p className="font-num text-xs text-muted-foreground">{detail}</p>}
          </TooltipContent>
        </Tooltip>
      ) : (
        button
      )}
      {editing && canEdit && slot && (
        <button
          type="button"
          aria-label={`Tirar ${name ?? 'ação'} da barra`}
          onClick={onRemove}
          className="absolute -top-1.5 -right-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full border border-border bg-popover hover:text-destructive"
        >
          <X size={10} />
        </button>
      )}
    </div>
  );
}
