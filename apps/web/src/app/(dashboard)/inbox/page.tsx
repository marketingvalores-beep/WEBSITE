'use client';

import { useEffect, useState } from 'react';
import { Bot, Send, User } from 'lucide-react';
import { api } from '@/lib/api';
import { Conversation, STAGE_LABELS } from '@/types';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export default function InboxPage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selected, setSelected] = useState<Conversation | null>(null);
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    loadConversations();
  }, [search]);

  useEffect(() => {
    if (selectedId) loadConversation(selectedId);
  }, [selectedId]);

  async function loadConversations() {
    const params = search ? `?search=${encodeURIComponent(search)}` : '';
    const data = await api.get<Conversation[]>(`/conversations${params}`);
    setConversations(data);
    if (!selectedId && data.length > 0) setSelectedId(data[0].id);
  }

  async function loadConversation(id: string) {
    const data = await api.get<Conversation>(`/conversations/${id}`);
    setSelected(data);
  }

  async function handleSend() {
    if (!draft.trim() || !selectedId) return;
    setSending(true);
    try {
      await api.post(`/conversations/${selectedId}/messages`, { body: draft });
      setDraft('');
      await loadConversation(selectedId);
    } finally {
      setSending(false);
    }
  }

  async function toggleAi() {
    if (!selected) return;
    await api.patch(`/conversations/${selected.id}`, { aiEnabled: !selected.aiEnabled });
    await loadConversation(selected.id);
  }

  return (
    <div className="flex h-[calc(100vh-3rem)] gap-4">
      <div className="flex w-80 flex-col rounded-lg border border-border bg-card">
        <div className="border-b border-border p-3">
          <Input placeholder="Buscar contacto..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="flex-1 overflow-y-auto">
          {conversations.map((c) => (
            <button
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              className={cn(
                'flex w-full flex-col gap-1 border-b border-border px-4 py-3 text-left hover:bg-muted',
                selectedId === c.id && 'bg-muted',
              )}
            >
              <div className="flex items-center justify-between">
                <span className="font-medium">{c.contact.name || c.contact.waId}</span>
                <Badge variant="muted">{STAGE_LABELS[c.stage]}</Badge>
              </div>
              <p className="truncate text-xs text-muted-foreground">{c.messages?.[0]?.content ?? 'Sin mensajes'}</p>
            </button>
          ))}
          {conversations.length === 0 && (
            <p className="p-4 text-sm text-muted-foreground">No hay conversaciones todavia.</p>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col rounded-lg border border-border bg-card">
        {selected ? (
          <>
            <div className="flex items-center justify-between border-b border-border p-4">
              <div>
                <p className="font-medium">{selected.contact.name || selected.contact.waId}</p>
                <p className="text-xs text-muted-foreground">
                  {selected.contact.waId} - Prob. de compra {selected.purchaseProbability}%
                </p>
              </div>
              <Button size="sm" variant={selected.aiEnabled ? 'default' : 'outline'} onClick={toggleAi}>
                <Bot className="mr-1 h-4 w-4" />
                IA {selected.aiEnabled ? 'activa' : 'pausada'}
              </Button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-4">
              {selected.messages.map((m) => (
                <div key={m.id} className={cn('flex', m.direction === 'OUTBOUND' ? 'justify-end' : 'justify-start')}>
                  <div
                    className={cn(
                      'max-w-md rounded-lg px-3 py-2 text-sm',
                      m.direction === 'OUTBOUND' ? 'bg-primary text-primary-foreground' : 'bg-muted',
                    )}
                  >
                    <p>{m.content}</p>
                    <div className="mt-1 flex items-center gap-1 text-[10px] opacity-70">
                      {m.senderType === 'AI' && <Bot className="h-3 w-3" />}
                      {m.senderType === 'HUMAN_AGENT' && <User className="h-3 w-3" />}
                      {new Date(m.createdAt).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2 border-t border-border p-3">
              <Input
                placeholder="Escribi un mensaje..."
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              />
              <Button onClick={handleSend} disabled={sending}>
                <Send className="h-4 w-4" />
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-1 items-center justify-center text-muted-foreground">
            Selecciona una conversacion
          </div>
        )}
      </div>
    </div>
  );
}
