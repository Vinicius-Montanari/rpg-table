import { Copy } from '@phosphor-icons/react';
import { toast } from '@/components/ui/sonner';
import { cn } from '@/lib/utils';

/** Código de convite com botão de copiar. */
export function CopyCode({ code, className }: { code: string; className?: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      toast.success('Código copiado');
    } catch {
      toast.error('Não foi possível copiar. Selecione o código e copie manualmente.');
    }
  }

  return (
    <button
      type="button"
      onClick={copy}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-lg border border-border/60 px-2.5 py-1 text-xs text-muted-foreground transition-colors hover:border-primary/35 hover:text-foreground',
        className,
      )}
    >
      Convite <span className="font-num font-semibold text-foreground">{code}</span>
      <Copy size={14} />
    </button>
  );
}
