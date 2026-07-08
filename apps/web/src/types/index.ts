export type ConversationStage =
  | 'NEW_LEAD'
  | 'INTERESTED'
  | 'QUALIFIED'
  | 'QUOTE_SENT'
  | 'FOLLOW_UP'
  | 'NEGOTIATION'
  | 'WON'
  | 'LOST'
  | 'RECURRING_CUSTOMER';

export const STAGE_LABELS: Record<ConversationStage, string> = {
  NEW_LEAD: 'Nuevo Lead',
  INTERESTED: 'Interesado',
  QUALIFIED: 'Calificado',
  QUOTE_SENT: 'Cotizacion enviada',
  FOLLOW_UP: 'Seguimiento',
  NEGOTIATION: 'Negociacion',
  WON: 'Venta cerrada',
  LOST: 'Cliente perdido',
  RECURRING_CUSTOMER: 'Cliente recurrente',
};

export const STAGE_ORDER: ConversationStage[] = [
  'NEW_LEAD',
  'INTERESTED',
  'QUALIFIED',
  'QUOTE_SENT',
  'FOLLOW_UP',
  'NEGOTIATION',
  'WON',
  'LOST',
  'RECURRING_CUSTOMER',
];

export interface Contact {
  id: string;
  waId: string;
  name?: string;
  email?: string;
  city?: string;
  contactCompany?: string;
  tags: string[];
  interests: string[];
  notes?: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  direction: 'INBOUND' | 'OUTBOUND';
  senderType: 'CONTACT' | 'AI' | 'HUMAN_AGENT' | 'SYSTEM';
  type: string;
  content?: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  stage: ConversationStage;
  aiEnabled: boolean;
  purchaseProbability: number;
  estimatedDealValue?: number;
  lastMessageAt?: string;
  contact: Contact;
  assignedUser?: { id: string; name: string };
  messages: Message[];
  notes?: { id: string; body: string; createdAt: string }[];
}

export interface DashboardOverview {
  totalMessages: number;
  aiMessages: number;
  humanMessages: number;
  totalConversations: number;
  avgResponseTimeSeconds: number;
  conversionRate: number;
  wonDealsCount: number;
  estimatedRevenue: number;
  lostCount: number;
  funnel: { stage: ConversationStage; count: number }[];
  dailyVolume: { day: string; count: number }[];
}
