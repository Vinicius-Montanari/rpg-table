import { useEffect, useRef, useState } from 'react';
import { ChatCircleDots, DiceFive, LockSimple } from '@phosphor-icons/react';
import { useChatStore, type ChatEntry } from '../store/useChatStore';
import { emitSendMessage } from '../realtime/socket';

function Entry({ m }: { m: ChatEntry }) {
  if (m.kind === 'dice') {
    return (
      <div className="my-1.5 rounded-xl border border-white/[0.07] bg-white/[0.028] p-3 shadow-md glow-purple">
        <div className="flex items-center justify-between text-xs border-b border-white/[0.05] pb-1 mb-1.5">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#E8EDF6]"><DiceFive size={14} /> {m.username}</span>
          <span className="font-num text-[10px] text-[#7C8899]">Rolagem</span>
        </div>
        <div className="flex items-center justify-between">
          <div>
            <div className="text-xs text-[#B4BECC] font-num">Fórmula: <strong className="text-[#E8EDF6]">{m.formula}</strong></div>
            <div className="text-[11px] text-[#7C8899] font-num">Dados: [{m.rolls?.join(', ')}]</div>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] text-[#7C8899]">Total</span>
            <span className="font-num text-xl font-bold text-[#A98BFF] drop-shadow">{m.total}</span>
          </div>
        </div>
      </div>
    );
  }
  if (m.kind === 'whisper') {
    return (
      <div className="my-1 rounded-lg border border-[#A98BFF]/30 bg-[#A98BFF]/10 px-3 py-2 text-xs italic shadow-sm">
        <span className="font-semibold text-[#A98BFF]"><LockSimple size={12} className="inline" /> {m.username}</span>
        <span className="text-[#B4BECC] font-num text-[10px]"> sussurrou</span>:
        <p className="mt-0.5 text-[#E8EDF6] not-italic">{m.content}</p>
      </div>
    );
  }
  return (
    <div className="my-0.5 rounded-lg px-2.5 py-1.5 text-xs transition-colors hover:bg-white/[0.03]">
      <span className="font-semibold text-[#A98BFF]">{m.username}</span>
      <span className="text-[#7C8899]">: </span>
      <span className="text-[#E8EDF6]">{m.content}</span>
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
    <div className="flex h-full flex-col bg-[#060C14]">
      <div className="flex-1 overflow-y-auto px-2 py-3 text-sm">
        {messages.length === 0 && (
          <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-center text-xs text-[#7C8899]">
            <ChatCircleDots size={22} className="mx-auto mb-1" />
            Nenhuma mensagem ainda.
            <div className="mt-2 text-[11px] text-[#B4BECC] font-num space-y-1">
              <div>Dica: digite <code className="bg-white/[0.04] px-1 py-0.5 rounded border border-white/[0.07] text-[#A98BFF]">/r 1d20+5</code> para rolar dados</div>
              <div>Ou <code className="bg-white/[0.04] px-1 py-0.5 rounded border border-white/[0.07] text-[#A98BFF]">/w usuario mensagem</code> para sussurrar</div>
            </div>
          </div>
        )}
        {messages.map((m) => (
          <Entry key={m.id} m={m} />
        ))}
        <div ref={endRef} />
      </div>

      <div className="flex gap-2 border-t border-white/[0.07] bg-white/[0.02] p-2.5">
        <input
          className="input font-sans text-xs"
          placeholder="Mensagem ou /r 1d20+5 ..."
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
        />
        <button className="btn btn-accent text-xs shrink-0 px-3" onClick={send}>
          Enviar
        </button>
      </div>
    </div>
  );
}

