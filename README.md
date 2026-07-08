# WhatsApp Business AI CRM

Plataforma SaaS multi-tenant que conecta la **API oficial de WhatsApp Business (Meta Cloud API)** con un asistente
comercial impulsado por IA (OpenAI + RAG), un CRM con embudo de ventas, seguimientos automaticos, envio de
documentos, campanas masivas y un dashboard en tiempo real.

> Construida sobre la API oficial de Meta — no usa WhatsApp Web ni automatizaciones no oficiales, para evitar
> inestabilidad y restricciones de cuenta.

## Stack

| Capa | Tecnologia |
|---|---|
| Frontend | Next.js 14 (App Router), React, TypeScript, Tailwind CSS, componentes estilo shadcn/ui, Recharts |
| Backend | NestJS, TypeScript, Swagger/OpenAPI |
| Base de datos | PostgreSQL + pgvector (embeddings), Prisma ORM |
| Colas / jobs | Redis + BullMQ (motor de seguimientos automaticos) |
| IA | OpenAI (chat completions + function calling + embeddings), RAG propio sobre pgvector |
| Mensajeria | Meta WhatsApp Cloud API (oficial) |
| Infraestructura | Docker, Docker Compose, GitHub Actions CI |

## Arquitectura del backend (NestJS)

```
apps/api/src/
  auth/            JWT, roles, registro multi-tenant, 2FA (TOTP)
  users/           Gestion de usuarios/agentes por empresa
  whatsapp/        Cliente de la Cloud API (envio) + gestion de numeros conectados
  contacts/        CRM de contactos
  conversations/   Orquestador: webhook entrante, embudo, notas, mensajes manuales
  ai/              Servicio de IA (prompt de asesor comercial, function calling, analisis)
  knowledge-base/  Ingesta de documentos (PDF/Word/Excel/FAQ) + RAG con pgvector
  documents/       Biblioteca de medios + envio automatico por palabra clave
  followups/       Motor de seguimientos automaticos (BullMQ) configurable
  reminders/       Recordatorios manuales para asesores
  dashboard/       Estadisticas y métricas agregadas
  campaigns/       Campanas masivas con plantillas de Meta
```

Cada modulo de dominio cuelga de `Company` (tenant). El flujo de un mensaje entrante es:

1. Meta llama a `POST /api/v1/webhooks/whatsapp` (verificado con `X-Hub-Signature-256`).
2. `InboundMessageService` identifica el numero/empresa, crea o actualiza el contacto y la conversacion.
3. Si la IA esta activa, `AiService` arma el prompt (persona de asesor comercial + contexto RAG de la base de
   conocimientos de la empresa) y llama a OpenAI con *function calling* para: enviar documentos, escalar a un
   humano, actualizar la etapa del embudo o programar un seguimiento.
4. La respuesta se envia por la Cloud API y se persiste como mensaje saliente.
5. `FollowupsService` reprograma la secuencia de seguimientos (1h / 24h / 3d / 7d / 15d, configurable) cada vez
   que hay actividad en la conversacion.

## Puesta en marcha rapida (Docker Compose)

```bash
cp .env.example .env
# completar OPENAI_API_KEY y, cuando tengas el WABA de Meta, los tokens desde el panel de Configuracion

docker compose up --build
```

- Frontend: http://localhost:3000
- API: http://localhost:3001/api/v1
- Swagger: http://localhost:3001/api/docs

Al levantar por primera vez, corre las migraciones y (opcional) el seed con datos de demo:

```bash
docker compose exec api npx prisma migrate deploy
docker compose exec api npm run prisma:seed   # usuario demo: owner@demo.com / Demo1234!
```

## Desarrollo local (sin Docker)

Requiere Node 20+, PostgreSQL 16 con la extension `vector`, y Redis.

```bash
npm install                     # instala backend y frontend (workspaces)

cd apps/api
cp .env.example .env
npx prisma migrate dev
npm run prisma:seed
npm run start:dev               # http://localhost:3001

cd ../web
cp .env.local.example .env.local
npm run dev                     # http://localhost:3000
```

## Conectar un numero de WhatsApp Business (API oficial)

1. Crea una app de tipo *Business* en [developers.facebook.com](https://developers.facebook.com) y agrega el
   producto **WhatsApp**.
2. Genera un token de acceso permanente (System User) con permisos `whatsapp_business_messaging` y
   `whatsapp_business_management`.
3. En el panel de Meta, configura el webhook con:
   - URL de callback: `https://tu-dominio.com/api/v1/webhooks/whatsapp`
   - Verify token: el mismo valor que `META_WEBHOOK_VERIFY_TOKEN`
   - Suscribite al campo `messages`.
4. En la app (Configuracion > Numeros de WhatsApp) cargá el `Phone Number ID`, el `WABA ID` y el access token.
   El token se guarda cifrado (AES-256-GCM) en la base de datos.

## Testing

```bash
cd apps/api
npm test           # unitarios (Jest)
npm run test:e2e   # e2e del flujo de autenticacion
```

CI (`.github/workflows/ci.yml`) corre type-check, tests y build de ambos paquetes en cada push/PR.

## Que esta implementado end-to-end

- Autenticacion multi-tenant (JWT, roles OWNER/ADMIN/SUPERVISOR/AGENT, 2FA TOTP).
- Conexion de multiples numeros de WhatsApp por empresa, con token cifrado.
- Recepcion y envio de mensajes por la Cloud API (texto, media, plantillas, ubicacion).
- IA conversacional con RAG real (embeddings OpenAI + pgvector) entrenable con PDF/Word/Excel/FAQ.
- Function calling para enviar documentos, escalar a humano, mover el embudo y disparar seguimientos.
- Motor de seguimientos automaticos configurable (BullMQ), con textos generados por IA no repetitivos.
- CRM de contactos, conversaciones con embudo de 9 etapas, notas internas, asignacion de asesor.
- Recordatorios manuales, dashboard con metricas en tiempo real, campanas masivas con plantillas de Meta.
- Panel completo en Next.js: login/registro, dashboard, inbox tipo WhatsApp, CRM, pipeline drag-and-drop,
  base de conocimiento, campanas, recordatorios y configuracion (numeros, usuarios, reglas de seguimiento).

## Roadmap (fuera del alcance de esta primera entrega)

Estos puntos del pedido original quedan documentados como extension natural de la arquitectura actual (los
modulos existentes ya estan preparados para integrarlos sin reescritura):

- Constructor visual de automatizaciones (drag-and-drop) — hoy la logica de flujo vive en `AiService` +
  function calling; un builder visual se modelaria como un grafo persistido que compila a las mismas acciones.
- Integraciones con Google Calendar/Drive/Gmail, HubSpot, Salesforce, Slack, Zapier, Make, Meta Ads,
  Instagram/Messenger — se integrarian como nuevos modulos que consumen los mismos servicios (`ContactsService`,
  `ConversationsService`, `WhatsappClientService`).
- Formularios web publicos que crean leads automaticamente.
- Despliegue en Kubernetes (el proyecto ya esta containerizado con Docker, listo para un Helm chart).
- Auditoria completa (el modelo `AuditLog` ya existe en el esquema, falta instrumentar todos los endpoints).

## Variables de entorno

Ver `.env.example` (raiz, para Docker Compose) y `apps/api/.env.example` (para correr la API sin Docker).
