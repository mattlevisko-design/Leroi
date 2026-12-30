import React, { useEffect, useRef, useState } from 'react';
import { Bot, RotateCcw, Send, X } from 'lucide-react';

interface Message {
  role: 'user' | 'model';
  text: string;
}

const HELLO: Message = {
  role: 'model',
  text: 'Salut ! Je suis DRK, l’assistant de Leroi Store. Pose-moi tes questions sur les packs de diamants, le paiement, les comptes Free Fire, les tournois ou le programme Prime.',
};

const SUGGESTIONS = [
  'Comment recharger mes diamants ?',
  'Quels sont les moyens de paiement ?',
  'Comment fonctionne le programme Prime ?',
  'Comment participer aux tournois ?',
];

export const DrkChat: React.FC<{ context: string }> = ({ context }) => {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([HELLO]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const session = useRef(0);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages, open]);

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || loading) return;
    const current = session.current;
    const history = [...messages, { role: 'user' as const, text: question }];
    setMessages(history);
    setInput('');
    setLoading(true);
    let reply = 'Je n’arrive pas à répondre pour le moment. Réessaie dans un instant.';
    try {
      const res = await fetch('/api/drk-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(1).slice(-10), context }),
      });
      const data = await res.json();
      if (res.ok && data.reply) reply = data.reply;
      else if (data.error) reply = data.error;
    } catch {
      /* message par défaut */
    }
    if (current !== session.current) return;
    setMessages([...history, { role: 'model', text: reply }]);
    setLoading(false);
  };

  const reset = () => {
    session.current += 1;
    setMessages([HELLO]);
    setLoading(false);
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} aria-label="Ouvrir l’assistant DRK"
        className="fixed right-4 bottom-24 z-40 w-16 h-16 rounded-full border-2 border-[#38BDF8] bg-[#12192B] text-[#38BDF8] flex flex-col items-center justify-center text-[10px] font-bold shadow-2xl cursor-pointer">
        <Bot className="w-6 h-6" />
        DRK
      </button>
    );
  }

  return (
    <div role="dialog" aria-label="Assistant DRK"
      className="fixed right-3 bottom-24 z-50 w-[min(92vw,24rem)] h-[min(65vh,32rem)] flex flex-col rounded-2xl border border-[#38BDF8]/40 bg-[#0E1422] shadow-2xl">
      <div className="flex items-center gap-3 p-4 border-b border-slate-400/15">
        <Bot className="w-6 h-6 text-[#38BDF8]" />
        <div className="flex-1">
          <p className="font-display font-bold">DRK</p>
          <p className="text-xs text-[#38BDF8]">Assistant Leroi Store</p>
        </div>
        <button type="button" onClick={reset} aria-label="Nouvelle conversation" className="p-2 cursor-pointer"><RotateCcw className="w-4 h-4" /></button>
        <button type="button" onClick={() => setOpen(false)} aria-label="Fermer" className="p-2 cursor-pointer"><X className="w-4 h-4" /></button>
      </div>
      <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
        {messages.map((m, i) => (
          <p key={i} className={`whitespace-pre-wrap rounded-xl p-3 border border-slate-400/15 ${m.role === 'user' ? 'ml-8 bg-[#2563EB]' : 'mr-4 bg-[#12192B]'}`}>{m.text}</p>
        ))}
        {messages.length === 1 && SUGGESTIONS.map((s) => (
          <button key={s} type="button" onClick={() => void send(s)} className="block rounded-xl border border-[#38BDF8]/40 px-3 py-2 text-xs text-[#38BDF8] cursor-pointer">{s}</button>
        ))}
        {loading && <p className="text-slate-400">DRK écrit…</p>}
        <div ref={endRef} />
      </div>
      <form onSubmit={(e) => { e.preventDefault(); void send(input); }} className="flex gap-2 p-3 border-t border-slate-400/15">
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} placeholder="Pose une question à DRK..."
          className="flex-1 min-w-0 rounded-xl bg-[#0B0F1A] border border-slate-400/20 px-3 py-2 text-sm" />
        <button type="submit" disabled={loading || !input.trim()} aria-label="Envoyer" className="rounded-xl bg-[#2563EB] px-3 disabled:opacity-50 cursor-pointer"><Send className="w-4 h-4" /></button>
      </form>
    </div>
  );
};
