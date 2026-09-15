import { create } from 'zustand';

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  destructive?: boolean;
}

export interface TextOptions {
  title: string;
  label: string;
  description?: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
}

export type DialogRequest =
  | { kind: 'confirm'; id: number; title: string; description?: string; confirmLabel: string; destructive: boolean; resolve: (ok: boolean) => void }
  | { kind: 'prompt'; id: number; title: string; label: string; description?: string; initialValue: string; placeholder?: string; confirmLabel: string; resolve: (value: string | null) => void };

interface DialogStore {
  current: DialogRequest | null;
  queue: DialogRequest[];
  open: (request: DialogRequest) => void;
  /** Responde o diálogo `id`. Ignora se ele não for mais o atual. */
  settle: (id: number, value: boolean | string | null) => void;
}

let seq = 0;

export const useDialogStore = create<DialogStore>((set, get) => ({
  current: null,
  queue: [],
  open: (request) => set((s) => (s.current ? { queue: [...s.queue, request] } : { current: request })),
  settle: (id, value) => {
    const current = get().current;
    if (!current || current.id !== id) return;
    if (current.kind === 'confirm') current.resolve(value === true);
    else current.resolve(typeof value === 'string' && value.trim() ? value.trim() : null);
    set((s) => ({ current: s.queue[0] ?? null, queue: s.queue.slice(1) }));
  },
}));

/** Substitui `confirm()`: resolve true se a pessoa confirmar. */
export function askConfirm(o: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) =>
    useDialogStore.getState().open({
      kind: 'confirm',
      id: ++seq,
      title: o.title,
      description: o.description,
      confirmLabel: o.confirmLabel ?? 'Confirmar',
      destructive: o.destructive ?? false,
      resolve,
    }),
  );
}

/** Substitui `prompt()`: resolve o texto aparado, ou null se cancelar. */
export function askText(o: TextOptions): Promise<string | null> {
  return new Promise((resolve) =>
    useDialogStore.getState().open({
      kind: 'prompt',
      id: ++seq,
      title: o.title,
      label: o.label,
      description: o.description,
      initialValue: o.initialValue ?? '',
      placeholder: o.placeholder,
      confirmLabel: o.confirmLabel ?? 'Salvar',
      resolve,
    }),
  );
}
