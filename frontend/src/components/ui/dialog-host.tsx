import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button, buttonVariants } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Field } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useDialogStore, type DialogRequest } from '@/lib/dialogs';

function PromptDialog({ request }: { request: Extract<DialogRequest, { kind: 'prompt' }> }) {
  const settle = useDialogStore((s) => s.settle);
  const [text, setText] = useState(request.initialValue);
  return (
    <Dialog open onOpenChange={(open) => !open && settle(request.id, null)}>
      <DialogContent className="max-w-md">
        <form
          className="grid gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (text.trim()) settle(request.id, text);
          }}
        >
          <DialogHeader>
            <DialogTitle>{request.title}</DialogTitle>
            {request.description && <DialogDescription>{request.description}</DialogDescription>}
          </DialogHeader>
          <Field id="dialog-host-text" label={request.label}>
            <Input id="dialog-host-text" autoFocus value={text} placeholder={request.placeholder} onChange={(e) => setText(e.target.value)} />
          </Field>
          <DialogFooter className="gap-2">
            <Button type="button" variant="ghost" onClick={() => settle(request.id, null)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!text.trim()}>
              {request.confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ConfirmDialog({ request }: { request: Extract<DialogRequest, { kind: 'confirm' }> }) {
  const settle = useDialogStore((s) => s.settle);
  return (
    <AlertDialog open onOpenChange={(open) => !open && settle(request.id, false)}>
      <AlertDialogContent className="max-w-md rounded-2xl">
        <AlertDialogHeader>
          <AlertDialogTitle>{request.title}</AlertDialogTitle>
          {request.description && <AlertDialogDescription>{request.description}</AlertDialogDescription>}
        </AlertDialogHeader>
        <AlertDialogFooter className="gap-2">
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction className={request.destructive ? buttonVariants({ variant: 'destructive' }) : undefined} onClick={() => settle(request.id, true)}>
            {request.confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

/** Mostra o diálogo pedido por askText/askConfirm. Montar uma vez, no App. */
export function DialogHost() {
  const current = useDialogStore((s) => s.current);
  if (!current) return null;
  return current.kind === 'prompt' ? <PromptDialog key={current.id} request={current} /> : <ConfirmDialog key={current.id} request={current} />;
}
