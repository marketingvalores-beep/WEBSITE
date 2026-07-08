'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Reminder {
  id: string;
  title: string;
  description?: string;
  dueAt: string;
  status: 'PENDING' | 'DONE' | 'CANCELLED';
}

export default function RemindersPage() {
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [title, setTitle] = useState('');
  const [dueAt, setDueAt] = useState('');

  useEffect(() => {
    refresh();
  }, []);

  async function refresh() {
    setReminders(await api.get<Reminder[]>('/reminders'));
  }

  async function createReminder() {
    if (!title || !dueAt) return;
    await api.post('/reminders', { title, dueAt: new Date(dueAt).toISOString() });
    setTitle('');
    setDueAt('');
    await refresh();
  }

  async function markDone(id: string) {
    await api.patch(`/reminders/${id}`, { status: 'DONE' });
    await refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Recordatorios</h1>
        <p className="text-sm text-muted-foreground">Tareas manuales para el equipo de ventas (llamadas, propuestas, visitas)</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nuevo recordatorio</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-3">
          <Input placeholder="Ej: Llamar el martes" value={title} onChange={(e) => setTitle(e.target.value)} />
          <Input type="datetime-local" value={dueAt} onChange={(e) => setDueAt(e.target.value)} />
          <Button onClick={createReminder}>Agregar</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Pendientes</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col divide-y divide-border">
            {reminders.map((r) => (
              <div key={r.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{r.title}</p>
                  <p className="text-xs text-muted-foreground">{new Date(r.dueAt).toLocaleString('es-AR')}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={r.status === 'DONE' ? 'success' : 'muted'}>{r.status}</Badge>
                  {r.status === 'PENDING' && (
                    <Button size="sm" variant="outline" onClick={() => markDone(r.id)}>
                      Marcar hecho
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {reminders.length === 0 && <p className="py-6 text-center text-muted-foreground">No hay recordatorios.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
