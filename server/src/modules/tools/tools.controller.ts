import { FastifyReply, FastifyRequest } from 'fastify';
import { ToolsService } from './tools.service';
import { validateSchema } from '../../utils/validation';
import { successResponse, startSSEStream } from '../../utils/response';
import { UnauthorizedError } from '../../utils/errors';
import {
  grammarCheckSchema,
  humanizeSchema,
  summarizeSchema,
  translateSchema,
  plagiarismCheckSchema,
  rewriteSentenceSchema,
  coWriterChatSchema,
} from '@rewritebot/shared';
import { aiOrchestrator } from '../../ai/AIOrchestrator';
import { z } from 'zod';

const citationSchema = z.object({
  source: z.object({
    type: z.enum(['book', 'article', 'website', 'journal', 'other']),
    title: z.string().min(1),
    authors: z.array(z.string()),
    year: z.number().optional(),
    publisher: z.string().optional(),
    url: z.string().url().optional(),
    doi: z.string().optional(),
    volume: z.string().optional(),
    issue: z.string().optional(),
    pages: z.string().optional(),
    accessed: z.string().optional(),
  }),
  style: z.enum(['apa', 'mla', 'chicago', 'harvard', 'ieee', 'vancouver']),
  providerId: z.string().uuid(),
  modelId: z.string().min(1),
});

export class ToolsController {
  private toolsService: ToolsService;

  constructor() {
    this.toolsService = new ToolsService();
  }

  /**
   * Check grammar
   * POST /api/v1/tools/grammar
   */
  async checkGrammar(
    request: FastifyRequest<{ Body: unknown }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(grammarCheckSchema, request.body);

    const result = await this.toolsService.checkGrammar(userId, {
      ...input,
      language: input.language || 'en',
    });

    successResponse(reply, result);
  }

  /**
   * Humanize text
   * POST /api/v1/tools/humanize
   */
  async humanize(
    request: FastifyRequest<{ Body: unknown }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(humanizeSchema, request.body);

    const result = await this.toolsService.humanize(userId, {
      ...input,
      language: input.language || 'auto',
    });

    successResponse(reply, result);
  }

  /**
   * Summarize text
   * POST /api/v1/tools/summarize
   */
  async summarize(
    request: FastifyRequest<{ Body: unknown }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(summarizeSchema, request.body);

    const result = await this.toolsService.summarize(userId, {
      ...input,
      language: input.language || 'auto',
    });

    successResponse(reply, result);
  }

  /**
   * Translate text
   * POST /api/v1/tools/translate
   */
  async translate(
    request: FastifyRequest<{ Body: unknown }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(translateSchema, request.body);

    const result = await this.toolsService.translate(userId, {
      ...input,
      sourceLanguage: input.sourceLanguage || 'auto',
    });

    successResponse(reply, result);
  }

  /**
   * Generate citation
   * POST /api/v1/tools/cite
   */
  async generateCitation(
    request: FastifyRequest<{ Body: unknown }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(citationSchema, request.body);

    const result = await this.toolsService.generateCitation(
      userId,
      input.source,
      input.style,
      input.providerId,
      input.modelId
    );

    successResponse(reply, result);
  }

  /**
   * Check plagiarism and originality
   * POST /api/v1/tools/plagiarism
   */
  async checkPlagiarism(
    request: FastifyRequest<{ Body: unknown }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(plagiarismCheckSchema, request.body);

    const result = await this.toolsService.checkPlagiarism(userId, {
      ...input,
      language: input.language || 'auto',
    });

    successResponse(reply, result);
  }

  /**
   * Rewrite a single flagged sentence with surrounding context
   * POST /api/v1/tools/rewrite-sentence
   */
  async rewriteSentence(
    request: FastifyRequest<{ Body: unknown }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(rewriteSentenceSchema, request.body);

    const result = await this.toolsService.rewriteSentence(userId, {
      targetSentence: input.targetSentence,
      prevSentence: input.prevSentence,
      nextSentence: input.nextSentence,
      mode: input.mode || 'humanize',
      language: input.language || 'auto',
      providerId: input.providerId,
      modelId: input.modelId,
    });

    successResponse(reply, result);
  }

  /**
   * Streaming AI Chat Co-Writer
   * POST /api/v1/tools/chat/stream
   */
  async chatStream(
    request: FastifyRequest<{ Body: unknown }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id as string | undefined;
    if (!userId) {
      throw new UnauthorizedError('Authentication required');
    }
    const input = validateSchema(coWriterChatSchema, request.body);

    const abortController = new AbortController();
    request.raw.on('close', () => {
      if (!reply.raw.writableEnded) {
        abortController.abort();
      }
    });

    startSSEStream(reply);

    try {
      for await (const chunk of aiOrchestrator.streamCoWriterChat({
        userId,
        messages: input.messages,
        documentContext: input.documentContext,
        quickAction: input.quickAction,
        providerId: input.providerId,
        modelId: input.modelId,
        signal: abortController.signal,
      })) {
        if (!reply.raw.writableEnded) {
          reply.raw.write(`data: ${JSON.stringify(chunk)}\n\n`);
        }
      }
      if (!reply.raw.writableEnded) {
        reply.raw.end();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Co-Writer failed';
      if (!reply.raw.writableEnded) {
        reply.raw.write(`data: ${JSON.stringify({ type: 'error', error: msg })}\n\n`);
        reply.raw.end();
      }
    }
  }
}
