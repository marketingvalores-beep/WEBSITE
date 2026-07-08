'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Conversation, ConversationStage, STAGE_LABELS, STAGE_ORDER } from '@/types';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';

export default function PipelinePage() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  useEffect(() => {
    api.get<Conversation[]>('/conversations').then(setConversations);
  }, []);

  async function moveToStage(id: string, stage: ConversationStage) {
    setConversations((prev) => prev.map((c) => (c.id === id ? { ...c, stage } : c)));
    await api.patch(`/conversations/${id}`, { stage });
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Embudo de ventas</h1>
        <p className="text-sm text-muted-foreground">Arrastra las tarjetas para cambiar la etapa de cada cliente</p>
      </div>

      <div className="flex gap-4 overflow-x-auto pb-4">
        {STAGE_ORDER.map((stage) => {
          const items = conversations.filter((c) => c.stage === stage);
          return (
            <div
              key={stage}
              className="flex w-64 shrink-0 flex-col gap-2 rounded-lg bg-muted/40 p-2"
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => draggingId && moveToStage(draggingId, stage)}
            >
              <div className="flex items-center justify-between px-2 py-1">
                <span className="text-sm font-medium">{STAGE_LABELS[stage]}</span>
                <Badge variant="muted">{items.length}</Badge>
              </div>
              <div className="flex flex-col gap-2">
                {items.map((c) => (
                  <Card
                    key={c.id}
                    draggable
                    onDragStart={() => setDraggingId(c.id)}
                    className="cursor-grab p-3 text-sm active:cursor-grabbing"
                  >
                    <p className="font-medium">{c.contact.name || c.contact.waId}</p>
                    <p className="text-xs text-muted-foreground">Prob. compra: {c.purchaseProbability}%</p>
                    {c.estimatedDealValue ? (
                      <p className="text-xs text-muted-foreground">
                        Valor estimado: ${Number(c.estimatedDealValue).toLocaleString('es-AR')}
                      </p>
                    ) : null}
                  </Card>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
