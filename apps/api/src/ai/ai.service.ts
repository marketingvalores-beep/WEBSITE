import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import OpenAI from 'openai';
import { ChatCompletionMessageParam, ChatCompletionTool } from 'openai/resources/chat/completions';
import { ConversationStage } from '@prisma/client';
import { KnowledgeBaseService } from '../knowledge-base/knowledge-base.service';
import { AiAction, AiAnalysis, AiReplyRequest, AiReplyResult } from './ai.types';

const FUNNEL_STAGES = Object.values(ConversationStage);

const TOOLS: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'send_document',
      description: 'Send a brochure, catalog, price list, presentation or any stored document/media to the customer when they ask for it.',
      parameters: {
        type: 'object',
        properties: {
          keywords: { type: 'string', description: 'Keywords describing what the customer wants (e.g. "brochure", "catalogo", "precio")' },
        },
        required: ['keywords'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'escalate_to_human',
      description: 'Hand off the conversation to a human sales agent when the customer explicitly asks for a person, is angry, or the request is too complex for the AI.',
      parameters: {
        type: 'object',
        properties: { reason: { type: 'string' } },
        required: ['reason'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_funnel_stage',
      description: 'Update the sales funnel stage of this conversation based on the latest exchange.',
      parameters: {
        type: 'object',
        properties: { stage: { type: 'string', enum: FUNNEL_STAGES } },
        required: ['stage'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'schedule_followup',
      description: 'Schedule an automatic follow-up because the customer did not give a final answer.',
      parameters: {
        type: 'object',
        properties: { reason: { type: 'string' } },
        required: ['reason'],
      },
    },
  },
];

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly openai: OpenAI;
  private readonly chatModel: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly knowledgeBaseService: KnowledgeBaseService,
  ) {
    this.openai = new OpenAI({ apiKey: this.configService.get<string>('openai.apiKey') });
    this.chatModel = this.configService.get<string>('openai.chatModel')!;
  }

  private buildSystemPrompt(currentStage: string, ragContext: string): string {
    return `Eres un asesor comercial experto que atiende clientes por WhatsApp Business en nombre de la empresa.
Tu objetivo es vender, resolver dudas, calificar al prospecto y avanzarlo en el embudo de ventas.

Reglas:
- Habla en espanol neutro, tono profesional pero cercano, como un vendedor humano (nunca digas que sos una IA a menos que te lo pregunten directamente).
- Se breve: respuestas de WhatsApp, no ensayos.
- Usa unicamente la informacion de la base de conocimientos de abajo para hablar de productos, precios y politicas. Si no sabes algo, ofrece derivarlo a un asesor humano en vez de inventar.
- Detecta intencion de compra, objeciones y urgencia, y actua en consecuencia.
- Si el cliente pide un documento, catalogo, precio en PDF, imagen, video o ubicacion, llama a la funcion send_document.
- Si el cliente pide hablar con una persona, esta enojado, o el pedido es demasiado complejo, llama a escalate_to_human.
- Actualiza la etapa del embudo con update_funnel_stage cuando corresponda.
- Si el cliente no da una respuesta definitiva, llama a schedule_followup.

Etapa actual del embudo: ${currentStage}

Base de conocimientos relevante (usar como unica fuente de verdad):
${ragContext || 'No hay informacion especifica cargada para esta consulta; responde de forma general y ofrece derivar a un asesor si se necesitan precios o detalles exactos.'}`;
  }

  async generateReply(request: AiReplyRequest): Promise<AiReplyResult> {
    const relevantChunks = await this.knowledgeBaseService
      .search(request.companyId, request.latestMessage)
      .catch(() => []);
    const ragContext = relevantChunks.map((c) => `- ${c.content}`).join('\n');

    const messages: ChatCompletionMessageParam[] = [
      { role: 'system', content: this.buildSystemPrompt(request.currentStage, ragContext) },
      ...request.history.map((h) => ({ role: h.role, content: h.content }) as ChatCompletionMessageParam),
      { role: 'user', content: request.latestMessage },
    ];

    const completion = await this.openai.chat.completions.create({
      model: this.chatModel,
      messages,
      tools: TOOLS,
      temperature: 0.6,
    });

    const choice = completion.choices[0];
    const actions: AiAction[] = [];

    for (const toolCall of choice.message.tool_calls ?? []) {
      try {
        const args = JSON.parse(toolCall.function.arguments || '{}');
        if (toolCall.function.name === 'send_document') {
          actions.push({ type: 'send_document', keywords: args.keywords });
        } else if (toolCall.function.name === 'escalate_to_human') {
          actions.push({ type: 'escalate_to_human', reason: args.reason });
        } else if (toolCall.function.name === 'update_funnel_stage') {
          actions.push({ type: 'update_funnel_stage', stage: args.stage });
        } else if (toolCall.function.name === 'schedule_followup') {
          actions.push({ type: 'schedule_followup', reason: args.reason });
        }
      } catch (error) {
        this.logger.warn(`Failed to parse tool call arguments: ${error}`);
      }
    }

    return {
      replyText: choice.message.content?.trim() || '¡Gracias por tu mensaje! En breve te responde uno de nuestros asesores.',
      actions,
    };
  }

  /** Generates a natural, non-repetitive follow-up message for a silent lead. */
  async generateFollowUpMessage(params: {
    contactName?: string;
    lastMessages: string[];
    daysSinceContact: number;
    stage: string;
  }): Promise<string> {
    const completion = await this.openai.chat.completions.create({
      model: this.chatModel,
      temperature: 0.9,
      messages: [
        {
          role: 'system',
          content:
            'Sos un asesor comercial haciendo seguimiento por WhatsApp a un lead que no respondio. ' +
            'Escribi un mensaje corto, natural y distinto a mensajes anteriores (evita sonar como un bot o plantilla repetida). ' +
            'No uses emojis en exceso. Se amable, agrega valor u ofrece ayuda, no seas insistente.',
        },
        {
          role: 'user',
          content: `Cliente: ${params.contactName ?? 'sin nombre'}. Etapa del embudo: ${params.stage}. Dias sin responder: ${params.daysSinceContact}.\nUltimos mensajes de la conversacion:\n${params.lastMessages.join('\n')}`,
        },
      ],
    });
    return completion.choices[0].message.content?.trim() ?? 'Hola! Seguimos a disposicion para lo que necesites.';
  }

  /** Full-conversation analysis used to update CRM fields automatically. */
  async analyzeConversation(messages: string[]): Promise<AiAnalysis> {
    const completion = await this.openai.chat.completions.create({
      model: this.chatModel,
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        {
          role: 'system',
          content:
            'Analiza la conversacion de ventas por WhatsApp y devuelve JSON estricto con: ' +
            '{"sentiment":"positive|neutral|negative","intent":"browsing|price_inquiry|ready_to_buy|support|complaint|other",' +
            '"urgency":"low|medium|high","purchaseProbability":0-100,"suggestedStage":"' +
            FUNNEL_STAGES.join('|') +
            '","summary":"resumen breve en espanol"}',
        },
        { role: 'user', content: messages.join('\n') },
      ],
    });
    return JSON.parse(completion.choices[0].message.content ?? '{}') as AiAnalysis;
  }

  async suggestReply(context: string, instruction: string): Promise<string> {
    const completion = await this.openai.chat.completions.create({
      model: this.chatModel,
      temperature: 0.7,
      messages: [
        { role: 'system', content: 'Sos un asistente que ayuda a un asesor humano a redactar respuestas de venta por WhatsApp.' },
        { role: 'user', content: `Contexto de la conversacion:\n${context}\n\nInstruccion: ${instruction}` },
      ],
    });
    return completion.choices[0].message.content?.trim() ?? '';
  }
}
