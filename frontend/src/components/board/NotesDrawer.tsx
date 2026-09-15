import { useEffect, useRef, useState } from 'react';
import { getGmNotes, saveGmNotes } from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import type { Campaign } from '../../types';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/sonner';
import { errorMessage } from '@/lib/errors';
import { cn } from '@/lib/utils';
import { Drawer } from './Drawer';

const SAVE_MS = 1000;
type Status = 'idle' | 'saving' | 'saved' | 'error';
const STATUS_TEXT: Record<Status, string> = {
  idle: '',
  saving: 'Salvando…',
  saved: 'Salvo',
  error: 'Não foi possível salvar. Continue escrevendo para tentar de novo.',
};

export function NotesDrawer({ campaign }: { campaign: Campaign }) {
  const token = useAuthStore((s) => s.token)!;
  const [text, setText] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef('');

  useEffect(() => {
    getGmNotes(token, campaign.id)
      .then((r) => {
        setText(r.text);
        latest.current = r.text;
      })
      .catch((err) => {
        setText('');
        toast.error(errorMessage(err, 'Não foi possível carregar as notas.'));
      });
  }, [token, campaign.id]);

  // Fechar a gaveta com alteração pendente salva na hora.
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        void saveGmNotes(token, campaign.id, latest.current);
      }
    },
    [token, campaign.id],
  );

  function onChange(value: string) {
    setText(value);
    latest.current = value;
    setStatus('idle');
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      timer.current = null;
      setStatus('saving');
      try {
        await saveGmNotes(token, campaign.id, value);
        setStatus('saved');
      } catch {
        setStatus('error');
      }
    }, SAVE_MS);
  }

  return (
    <Drawer title="Notas da sessão" description="Só você vê">
      <div className="flex min-h-0 flex-1 flex-col gap-2 p-4">
        {text === null ? (
          <p className="text-xs text-muted-foreground">Carregando notas…</p>
        ) : (
          <Textarea
            id="gm-notes"
            aria-label="Notas da sessão"
            className="min-h-0 flex-1 resize-none text-[13px] leading-relaxed"
            maxLength={20000}
            value={text}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Ganchos, segredos, o que cada PNJ sabe…"
          />
        )}
        <p aria-live="polite" className={cn('h-4 text-[11px]', status === 'error' ? 'text-destructive' : 'text-muted-foreground')}>
          {STATUS_TEXT[status]}
        </p>
      </div>
    </Drawer>
  );
}
