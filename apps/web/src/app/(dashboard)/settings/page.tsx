'use client';

import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface WhatsappNumber {
  id: string;
  displayPhoneNumber: string;
  phoneNumberId: string;
  status: string;
}

interface AppUser {
  id: string;
  email: string;
  name: string;
  role: string;
  isActive: boolean;
}

interface FollowUpRule {
  id: string;
  name: string;
  delayMinutes: number;
  active: boolean;
}

const TABS = ['whatsapp', 'users', 'followups'] as const;
type Tab = (typeof TABS)[number];

export default function SettingsPage() {
  const [tab, setTab] = useState<Tab>('whatsapp');

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-semibold">Configuracion</h1>
        <p className="text-sm text-muted-foreground">Numeros de WhatsApp, usuarios y reglas de seguimiento</p>
      </div>

      <div className="flex gap-2 border-b border-border">
        {TABS.map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={cn(
              'border-b-2 px-4 py-2 text-sm font-medium',
              tab === t ? 'border-primary text-primary' : 'border-transparent text-muted-foreground',
            )}
          >
            {t === 'whatsapp' ? 'Numeros de WhatsApp' : t === 'users' ? 'Usuarios' : 'Reglas de seguimiento'}
          </button>
        ))}
      </div>

      {tab === 'whatsapp' && <WhatsappNumbersTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'followups' && <FollowUpsTab />}
    </div>
  );
}

function WhatsappNumbersTab() {
  const [numbers, setNumbers] = useState<WhatsappNumber[]>([]);
  const [phoneNumberId, setPhoneNumberId] = useState('');
  const [wabaId, setWabaId] = useState('');
  const [displayPhoneNumber, setDisplayPhoneNumber] = useState('');
  const [accessToken, setAccessToken] = useState('');

  useEffect(() => {
    refresh();
  }, []);

  async function refresh() {
    setNumbers(await api.get<WhatsappNumber[]>('/whatsapp-numbers'));
  }

  async function connect() {
    if (!phoneNumberId || !wabaId || !displayPhoneNumber || !accessToken) return;
    await api.post('/whatsapp-numbers', { phoneNumberId, wabaId, displayPhoneNumber, accessToken });
    setPhoneNumberId('');
    setWabaId('');
    setDisplayPhoneNumber('');
    setAccessToken('');
    await refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Conectar numero (API oficial de Meta)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Phone Number ID" value={phoneNumberId} onChange={(e) => setPhoneNumberId(e.target.value)} />
          <Input placeholder="WABA ID" value={wabaId} onChange={(e) => setWabaId(e.target.value)} />
          <Input
            placeholder="Numero visible (+54 9 11...)"
            value={displayPhoneNumber}
            onChange={(e) => setDisplayPhoneNumber(e.target.value)}
          />
          <Input
            placeholder="Access token permanente"
            type="password"
            value={accessToken}
            onChange={(e) => setAccessToken(e.target.value)}
          />
          <Button onClick={connect} className="sm:col-span-2">
            Conectar numero
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Numeros conectados</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col divide-y divide-border">
            {numbers.map((n) => (
              <div key={n.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{n.displayPhoneNumber}</p>
                  <p className="text-xs text-muted-foreground">Phone Number ID: {n.phoneNumberId}</p>
                </div>
                <Badge variant={n.status === 'CONNECTED' ? 'success' : 'destructive'}>{n.status}</Badge>
              </div>
            ))}
            {numbers.length === 0 && <p className="py-6 text-center text-muted-foreground">No conectaste ningun numero.</p>}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function UsersTab() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    refresh();
  }, []);

  async function refresh() {
    setUsers(await api.get<AppUser[]>('/users'));
  }

  async function invite() {
    if (!email || !name || !password) return;
    await api.post('/users', { email, name, temporaryPassword: password, role: 'AGENT' });
    setEmail('');
    setName('');
    setPassword('');
    await refresh();
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>Invitar asesor</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-4">
          <Input placeholder="Nombre" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input placeholder="Contrasena temporal" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button onClick={invite}>Invitar</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Equipo</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col divide-y divide-border">
            {users.map((u) => (
              <div key={u.id} className="flex items-center justify-between py-3">
                <div>
                  <p className="font-medium">{u.name}</p>
                  <p className="text-xs text-muted-foreground">{u.email}</p>
                </div>
                <Badge variant="muted">{u.role}</Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function FollowUpsTab() {
  const [rules, setRules] = useState<FollowUpRule[]>([]);

  useEffect(() => {
    api.get<FollowUpRule[]>('/follow-up-rules').then(setRules);
  }, []);

  function formatDelay(minutes: number) {
    if (minutes < 60) return `${minutes} min`;
    if (minutes < 60 * 24) return `${Math.round(minutes / 60)} hs`;
    return `${Math.round(minutes / (60 * 24))} dias`;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Secuencia de seguimiento automatico</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col divide-y divide-border">
          {rules.map((r) => (
            <div key={r.id} className="flex items-center justify-between py-3">
              <p className="font-medium">{r.name}</p>
              <div className="flex items-center gap-2">
                <Badge variant="muted">Espera {formatDelay(r.delayMinutes)}</Badge>
                <Badge variant={r.active ? 'success' : 'destructive'}>{r.active ? 'Activa' : 'Inactiva'}</Badge>
              </div>
            </div>
          ))}
          {rules.length === 0 && <p className="py-6 text-center text-muted-foreground">No hay reglas configuradas.</p>}
        </div>
      </CardContent>
    </Card>
  );
}
