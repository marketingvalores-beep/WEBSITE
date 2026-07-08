export interface ConversationHistoryItem {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiReplyRequest {
  companyId: string;
  contactName?: string;
  history: ConversationHistoryItem[];
  latestMessage: string;
  currentStage: string;
}

export type AiAction =
  | { type: 'send_document'; keywords: string }
  | { type: 'escalate_to_human'; reason: string }
  | { type: 'update_funnel_stage'; stage: string }
  | { type: 'schedule_followup'; reason: string };

export interface AiReplyResult {
  replyText: string;
  actions: AiAction[];
}

export interface AiAnalysis {
  sentiment: 'positive' | 'neutral' | 'negative';
  intent: 'browsing' | 'price_inquiry' | 'ready_to_buy' | 'support' | 'complaint' | 'other';
  urgency: 'low' | 'medium' | 'high';
  purchaseProbability: number;
  suggestedStage: string;
  summary: string;
}
