'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Contact } from '@/types';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';

export default function ContactsPage() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState('');

  useEffect(() => {
    const params = search ? `?search=${encodeURIComponent(search)}` : '';
    api.get<Contact[]>(`/contacts${params}`).then(setContacts);
  }, [search]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Contactos (CRM)</h1>
          <p className="text-sm text-muted-foreground">Base de clientes y prospectos capturados desde WhatsApp</p>
        </div>
        <Input
          placeholder="Buscar por nombre, telefono o email..."
          className="w-72"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <Card className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/50 text-left text-muted-foreground">
            <tr>
              <th className="p-3">Nombre</th>
              <th className="p-3">WhatsApp</th>
              <th className="p-3">Email</th>
              <th className="p-3">Ciudad</th>
              <th className="p-3">Etiquetas</th>
              <th className="p-3">Ultimo contacto</th>
            </tr>
          </thead>
          <tbody>
            {contacts.map((c) => (
              <tr key={c.id} className="border-b border-border last:border-0 hover:bg-muted/40">
                <td className="p-3 font-medium">{c.name || '(sin nombre)'}</td>
                <td className="p-3">{c.waId}</td>
                <td className="p-3">{c.email ?? '-'}</td>
                <td className="p-3">{c.city ?? '-'}</td>
                <td className="p-3">
                  <div className="flex flex-wrap gap-1">
                    {c.tags.map((tag) => (
                      <Badge key={tag} variant="muted">
                        {tag}
                      </Badge>
                    ))}
                  </div>
                </td>
                <td className="p-3 text-muted-foreground">{new Date(c.updatedAt).toLocaleDateString('es-AR')}</td>
              </tr>
            ))}
            {contacts.length === 0 && (
              <tr>
                <td className="p-6 text-center text-muted-foreground" colSpan={6}>
                  No hay contactos todavia.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </Card>
    </div>
  );
}
