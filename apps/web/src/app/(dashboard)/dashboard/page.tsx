'use client';

import { useEffect, useState } from 'react';
import { MessageSquare, Clock, TrendingUp, DollarSign } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, CartesianGrid } from 'recharts';
import { api } from '@/lib/api';
import { DashboardOverview, STAGE_LABELS } from '@/types';
import { StatCard } from '@/components/stat-card';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export default function DashboardPage() {
  const [data, setData] = useState<DashboardOverview | null>(null);

  useEffect(() => {
    api.get<DashboardOverview>('/dashboard/overview').then(setData).catch(() => setData(null));
  }, []);

  if (!data) {
    return <div className="text-muted-foreground">Cargando estadisticas...</div>;
  }

  const chartData = data.dailyVolume.map((d) => ({
    day: new Date(d.day).toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit' }),
    mensajes: d.count,
  }));

  const funnelData = data.funnel.map((f) => ({ stage: STAGE_LABELS[f.stage] ?? f.stage, count: f.count }));

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Dashboard</h1>
        <p className="text-sm text-muted-foreground">Resumen de actividad de los ultimos 30 dias</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="Mensajes totales" value={data.totalMessages} icon={MessageSquare} hint={`${data.aiMessages} por IA / ${data.humanMessages} humanos`} />
        <StatCard title="Tiempo de respuesta" value={`${data.avgResponseTimeSeconds}s`} icon={Clock} hint="Promedio de respuesta a clientes" />
        <StatCard title="Tasa de conversion" value={`${data.conversionRate}%`} icon={TrendingUp} hint={`${data.wonDealsCount} ventas cerradas`} />
        <StatCard title="Ingresos estimados" value={`$${Number(data.estimatedRevenue).toLocaleString('es-AR')}`} icon={DollarSign} hint="Negocios ganados" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Volumen de mensajes (diario)</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="day" fontSize={12} />
                <YAxis fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="mensajes" stroke="hsl(152 60% 36%)" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Embudo de ventas</CardTitle>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelData} layout="vertical" margin={{ left: 24 }}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis type="number" fontSize={12} allowDecimals={false} />
                <YAxis type="category" dataKey="stage" width={130} fontSize={11} />
                <Tooltip />
                <Bar dataKey="count" fill="hsl(152 60% 36%)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
