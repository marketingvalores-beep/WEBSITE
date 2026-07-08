'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface Campaign {
  id: string;
  name: string;
  templateName: string;
  targetTags: string[];
  status: string;
  sentCount: number;
  deliveredCount: number;
  failedCount: number;
  scheduledAt?: string;
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [name, setName] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [tags, setTags] = useState('');

  useEffect(() => {
    refresh();
  }, []);

  async function refresh() {
    setCampaigns(await api.get<Campaign[]>('/campaigns'));
  }

  async function createCampaign() {
    if (!name || !templateName) return;
    await api.post('/campaigns', {
      name,
      templateName,
      targetTags: tags.split(',').map((t) => t.trim()).filter(Boolean),
    });
    setName('');
    setTemplateName('');
    setTags('');
    await refresh();
  }

  async function launch(id: string) {
    await api.post(`/campaigns/${id}/launch`);
    await refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Campanas masivas</h1>
        <p className="text-sm text-muted-foreground">
          Envia plantillas aprobadas por Meta a contactos segmentados por etiquetas
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Nueva campana</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input placeholder="Nombre de la campana" value={name} onChange={(e) => setName(e.target.value)} />
          <Input
            placeholder="Nombre de plantilla (Meta)"
            value={templateName}
            onChange={(e) => setTemplateName(e.target.value)}
          />
          <Input placeholder="Etiquetas (separadas por coma)" value={tags} onChange={(e) => setTags(e.target.value)} />
          <Button onClick={createCampaign}>Crear campana</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Campanas</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col divide-y divide-border">
            {campaigns.map((c) => (
              <div key={c.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{c.name}</p>
                  <p className="text-xs text-muted-foreground">
                    Plantilla: {c.templateName} - Enviados: {c.sentCount} - Fallidos: {c.failedCount}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="muted">{c.status}</Badge>
                  {c.status === 'DRAFT' && (
                    <Button size="sm" onClick={() => launch(c.id)}>
                      Lanzar ahora
                    </Button>
                  )}
                </div>
              </div>
            ))}
            {campaigns.length === 0 && (
              <p className="py-6 text-center text-muted-foreground">No creaste campanas todavia.</p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
