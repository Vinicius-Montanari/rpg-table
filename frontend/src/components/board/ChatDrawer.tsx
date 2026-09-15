import { useEffect, useRef, useState, type FormEvent } from 'react';
import { DiceFive, EyeSlash, LockSimple, PaperPlaneRight } from '@phosphor-icons/react';
import { emitSendMessage } from '../../realtime/socket';
import { useChatStore, type ChatEntry } from '../../store/useChatStore';
import type { Campaign } from '../../types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Drawer } from './Drawer';

export function ChatLine({ entry }: { entry: ChatEntry }) {
  if (entry.kind === 'dice') {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border/60 bg-foreground/[0.03] px-3 py-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
            <DiceFive size={12} />
            {entry.username}
            {entry.secret && (
              <span className="inline-flex items-center gap-1 text-primary">
                <EyeSlash size={12} />
                só o mestre vê
              </span>
            )}
          </p>
          {entry.label && <p className="truncate text-[12.5px] font-medium">{entry.label}</p>}
          <p className="font-num text-[13px]">{entry.formula}</p>
          {entry.rolls && <p className="font-num truncate text-[11px] text-muted-foreground">[{entry.rolls.join(', ')}]</p>}
        </div>
        <span className="font-num text-2xl font-semibold">{entry.total}</span>
      </div>
    );
  }
  if (entry.kind === 'whisper') {
    return (
      <div className="rounded-xl border border-primary/25 bg-primary/[0.06] px-3 py-2 text-[12.5px]">
        <p className="flex items-center gap-1.5 text-[11px] text-primary">
          <LockSimple size={12} />
          {entry.username} sussurrou{entry.to ? ` para ${entry.to}` : ''}
        </p>
        <p>{entry.content}</p>
      </div>
    );
  }
  return (
    <p className="text-[12.5px] leading-relaxed">
      <span className="font-semibold">{entry.username}</span> <span className="text-secondary-foreground">{entry.content}</span>
    </p>
  );
}

export function ChatDrawer({ campaign }: { campaign: Campaign }) {
  const messages = useChatStore((s) => s.messages);
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  function send(e: FormEvent) {
    e.preventDefault();
    const content = text.trim();
    if (!content) return;
    emitSendMessage(campaign.id, content);
    setText('');
  }

  return (
    <Drawer title="Chat" description="Mensagens e rolagens da mesa">
      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto px-4 py-3">
        {messages.length === 0 && (
          <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
            Nenhuma mensagem ainda. Use <span className="font-num text-foreground">/r 1d20+5</span> para rolar dados e{' '}
            <span className="text-foreground">/w nome mensagem</span> para sussurrar.
          </p>
        )}
        {messages.map((m) => (
          <ChatLine key={m.id} entry={m} />
        ))}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-border/60 p-3">
        <Input id="mesa-chat-input" aria-label="Mensagem" placeholder="Mensagem ou /r 1d20+5" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" />
        <Button type="submit" size="icon" aria-label="Enviar" disabled={!text.trim()}>
          <PaperPlaneRight size={16} />
        </Button>
      </form>
    </Drawer>
  );
}
