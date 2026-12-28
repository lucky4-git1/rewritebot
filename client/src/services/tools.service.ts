import { apiClient, API_BASE_URL } from './api';
import {
  AIChunk,
  CoWriterChatInput,
  PlagiarismCheckRequest,
  PlagiarismCheckResponse,
  PlagiarismMatch,
  PlagiarismSource,
} from '@rewritebot/shared';

export type {
  PlagiarismCheckRequest,
  PlagiarismCheckResponse,
  PlagiarismMatch,
  PlagiarismSource,
};

export interface GrammarCheckRequest {
  text: string;
  language?: string;
  providerId: string;
  modelId: string;
}

export interface GrammarCorrection {
  type: 'spelling' | 'grammar' | 'punctuation' | 'style';
  original: string;
  corrected: string;
  position: number;
  explanation: string;
}

export interface GrammarCheckResponse {
  correctedText: string;
  corrections: GrammarCorrection[];
  provider: string;
  model: string;
  latency: number;
}

export interface HumanizeRequest {
  text: string;
  mode: 'natural' | 'casual' | 'professional' | 'academic' | 'conversational';
  language?: string;
  providerId: string;
  modelId: string;
}

export interface SummarizeRequest {
  text: string;
  length: 'short' | 'medium' | 'detailed';
  format: 'paragraph' | 'bullets' | 'key-points' | 'executive';
  language?: string;
  providerId: string;
  modelId: string;
}

export interface TranslateRequest {
  text: string;
  sourceLanguage?: string;
  targetLanguage: string;
  providerId: string;
  modelId: string;
}

export interface CitationSource {
  type: 'book' | 'article' | 'website' | 'journal' | 'other';
  title: string;
  authors: string[];
  year?: number;
  publisher?: string;
  url?: string;
  doi?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  accessed?: string;
}

export interface CitationRequest {
  source: CitationSource;
  style: 'apa' | 'mla' | 'chicago' | 'harvard' | 'ieee' | 'vancouver';
  providerId: string;
  modelId: string;
}

export interface CitationResponse {
  citation: string;
  inText: string;
  style: string;
  provider: string;
  model: string;
  latency: number;
}

export interface ToolResponse {
  text: string;
  provider: string;
  model: string;
  latency: number;
}

export interface RewriteSentenceRequest {
  targetSentence: string;
  prevSentence?: string;
  nextSentence?: string;
  mode?: string;
  language?: string;
  providerId: string;
  modelId: string;
}

export interface RewriteSentenceResponse {
  alternatives: string[];
  provider: string;
  model: string;
  latency: number;
}

class ToolsService {
  async checkGrammar(request: GrammarCheckRequest): Promise<GrammarCheckResponse> {
    return apiClient.post<GrammarCheckResponse>('/tools/grammar', request);
  }

  async humanize(request: HumanizeRequest): Promise<ToolResponse> {
    return apiClient.post<ToolResponse>('/tools/humanize', request);
  }

  async summarize(request: SummarizeRequest): Promise<ToolResponse> {
    return apiClient.post<ToolResponse>('/tools/summarize', request);
  }

  async translate(request: TranslateRequest): Promise<ToolResponse> {
    return apiClient.post<ToolResponse>('/tools/translate', request);
  }

  async generateCitation(request: CitationRequest): Promise<CitationResponse> {
    return apiClient.post<CitationResponse>('/tools/cite', request);
  }

  async checkPlagiarism(request: PlagiarismCheckRequest): Promise<PlagiarismCheckResponse> {
    return apiClient.post<PlagiarismCheckResponse>('/tools/plagiarism', request);
  }

  async rewriteSentence(request: RewriteSentenceRequest): Promise<RewriteSentenceResponse> {
    return apiClient.post<RewriteSentenceResponse>('/tools/rewrite-sentence', request);
  }

  async *coWriterChatStream(
    request: CoWriterChatInput,
    signal?: AbortSignal
  ): AsyncGenerator<AIChunk, void, unknown> {
    const streamUrl = `${API_BASE_URL.replace(/\/+$/, '')}/tools/chat/stream`;
    const token =
      apiClient.getAccessToken() ||
      (typeof window !== 'undefined' ? localStorage.getItem('accessToken') : '');

    const response = await fetch(streamUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: token ? `Bearer ${token}` : '',
      },
      body: JSON.stringify(request),
      signal,
    });

    if (!response.ok) {
      let errMessage = `HTTP error (${response.status})`;
      try {
        const errJson = await response.json();
        if (errJson?.error?.message) errMessage = errJson.error.message;
      } catch {
        // ignore JSON parse failure
      }
      throw new Error(errMessage);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body');

    const decoder = new TextDecoder();
    let buffer = '';

    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split(/\r?\n\r?\n/);
        buffer = events.pop() || '';

        for (const event of events) {
          for (const line of event.split(/\r?\n/)) {
            const trimmed = line.trim();
            if (trimmed.startsWith('data:')) {
              const payload = trimmed.replace(/^data:\s*/, '');
              try {
                yield JSON.parse(payload) as AIChunk;
              } catch {
                // ignore malformed trailing lines
              }
            }
          }
        }
      }
    } finally {
      reader.releaseLock();
    }
  }
}

export const toolsService = new ToolsService();
