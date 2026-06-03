import { useEffect, useRef, useState } from 'react';
import { useChatStore, type ChatEntry } from '../store/useChatStore';
import { emitSendMessage } from '../realtime/socket';

function Entry({ m }: { m: ChatEntry }) {
  if (m.kind === 'dice') {
    return (
      <div className="rounded-md bg-violet-950/40 px-2 py-1">
        <span className="font-semibold text-violet-300">{m.username}</span> rolou{' '}
        <span className="text-zinc-400">{m.formula}</span> ={' '}
        <span className="font-bold text-violet-200">{m.total}</span>
        <span className="text-zinc-500"> [{m.rolls?.join(', ')}]</span>
      </div>
    );
  }
  if (m.kind === 'whisper') {
    return (
      <div className="rounded-md bg-fuchsia-950/30 px-2 py-1 italic">
        <span className="font-semibold text-fuchsia-300">{m.username}</span>
        <span className="text-zinc-500"> (sussurro)</span>: {m.content}
      </div>
    );
  }
  return (
    <div className="px-2 py-1">
      <span className="font-semibold text-zinc-200">{m.username}</span>
      <span className="text-zinc-500">: </span>
      <span className="text-zinc-300">{m.content}</span>
    </div>
  );
}

export function ChatPanel({ campaignId }: { campaignId: string }) {
  const messages = useChatStore((s) => s.messages);
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  function send() {
    const t = text.trim();
    if (!t) return;
    emitSendMessage(campaignId, t);
    setText('');
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-1 py-2 text-sm">
        {messages.length === 0 && (
          <div className="px-2 text-xs text-zinc-600">
            Sem mensagens. Use <code>/r 1d20+3</code> para rolar ou <code>/w nome msg</code> para sussurrar.
          </div>
        )}
        {messages.map((m) => (
          <Entry key={m.id} m={m} />
        ))}
        <div ref={endRef} />
      </div>
      <div className="flex gap-2 border-t border-zinc-800 p-2">
        <input
          className="input"
          placeholder="mensagem, /r 2d6+1, /w nome ..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
        />
        <button className="btn shrink-0" onClick={send}>
          Enviar
        </button>
      </div>
    </div>
  );
}
