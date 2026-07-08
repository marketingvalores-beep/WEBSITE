'use client';

import { useEffect, useState } from 'react';
import { Upload } from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface KnowledgeDoc {
  id: string;
  name: string;
  sourceType: string;
  status: 'PENDING' | 'PROCESSING' | 'READY' | 'FAILED';
  errorMessage?: string;
  createdAt: string;
  _count?: { chunks: number };
}

const STATUS_VARIANT: Record<KnowledgeDoc['status'], 'muted' | 'success' | 'warning' | 'destructive'> = {
  PENDING: 'muted',
  PROCESSING: 'warning',
  READY: 'success',
  FAILED: 'destructive',
};

export default function KnowledgeBasePage() {
  const [docs, setDocs] = useState<KnowledgeDoc[]>([]);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    refresh();
  }, []);

  async function refresh() {
    const data = await api.get<KnowledgeDoc[]>('/knowledge-base');
    setDocs(data);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase();
      const sourceType = ext === 'pdf' ? 'PDF' : ext === 'docx' ? 'DOCX' : ext === 'xlsx' ? 'XLSX' : 'TEXT';
      const formData = new FormData();
      formData.append('file', file);
      formData.append('sourceType', sourceType);
      formData.append('name', file.name);
      await api.post('/knowledge-base/upload', formData);
      await refresh();
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  }

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Base de conocimiento</h1>
        <p className="text-sm text-muted-foreground">
          La IA responde exclusivamente con la informacion cargada aca (PDF, Word, Excel, FAQs)
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Subir documento</CardTitle>
        </CardHeader>
        <CardContent>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed border-border p-8 text-center text-muted-foreground hover:bg-muted/40">
            <Upload className="h-6 w-6" />
            <span>{uploading ? 'Procesando...' : 'Hace click para subir un PDF, Word o Excel'}</span>
            <input type="file" className="hidden" accept=".pdf,.docx,.xlsx,.txt" onChange={handleFileUpload} disabled={uploading} />
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Documentos indexados</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col divide-y divide-border">
            {docs.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{doc.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {doc.sourceType} - {doc._count?.chunks ?? 0} fragmentos indexados
                  </p>
                </div>
                <Badge variant={STATUS_VARIANT[doc.status]}>{doc.status}</Badge>
              </div>
            ))}
            {docs.length === 0 && <p className="py-6 text-center text-muted-foreground">Aun no subiste documentos.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
