import { create } from 'zustand';
import type { CoWriterChatInput } from '@rewritebot/shared';
import { toolsService } from '../services/tools.service';

export interface CoWriterMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
}

interface CoWriterState {
  messages: CoWriterMessage[];
  isStreaming: boolean;
  includeDraftContext: boolean;
  error: string | null;
  abortController: AbortController | null;

  setIncludeDraftContext: (val: boolean) => void;
  sendMessage: (params: {
    prompt: string;
    quickAction?: CoWriterChatInput['quickAction'];
    documentContext?: string;
    providerId: string;
    modelId: string;
    onTokenComplete?: () => void;
  }) => Promise<void>;
  stopStreaming: () => void;
  clearMessages: () => void;
  reset: () => void;
}

export const useCoWriterStore = create<CoWriterState>((set, get) => ({
  messages: [],
  isStreaming: false,
  includeDraftContext: true,
  error: null,
  abortController: null,

  setIncludeDraftContext: (val) => set({ includeDraftContext: val }),

  sendMessage: async ({
    prompt,
    quickAction = 'chat',
    documentContext,
    providerId,
    modelId,
    onTokenComplete,
  }) => {
    const trimmed = prompt.trim();
    if (!trimmed || get().isStreaming) return;

    const controller = new AbortController();
    const userMsg: CoWriterMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: trimmed,
      createdAt: new Date().toISOString(),
    };
    const assistantId = `a_${Date.now() + 1}`;
    const placeholderAssistant: CoWriterMessage = {
      id: assistantId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
    };

    const historyForApi = [...get().messages, userMsg]
      .slice(-16)
      .map((m) => ({ role: m.role, content: m.content }));

    set((state) => ({
      messages: [...state.messages, userMsg, placeholderAssistant],
      isStreaming: true,
      error: null,
      abortController: controller,
    }));

    try {
      let accumulated = '';
      for await (const chunk of toolsService.coWriterChatStream(
        {
          messages: historyForApi,
          documentContext:
            get().includeDraftContext && documentContext?.trim()
              ? documentContext.trim().slice(0, 20000)
              : undefined,
          quickAction,
          providerId,
          modelId,
        },
        controller.signal
      )) {
        if (chunk.type === 'token' && chunk.content) {
          accumulated += chunk.content;
          set((state) => ({
            messages: state.messages.map((m) =>
              m.id === assistantId ? { ...m, content: accumulated } : m
            ),
          }));
        } else if (chunk.type === 'error') {
          throw new Error(chunk.error || 'Co-Writer generation error');
        }
      }
      onTokenComplete?.();
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        const msg = err?.message || 'Failed to stream Co-Writer response';
        set((state) => ({
          error: msg,
          messages: state.messages.filter((m) => m.id !== assistantId || m.content.trim().length > 0),
        }));
      }
    } finally {
      set({ isStreaming: false, abortController: null });
    }
  },

  stopStreaming: () => {
    const ctrl = get().abortController;
    if (ctrl) ctrl.abort();
    set({ isStreaming: false, abortController: null });
  },

  clearMessages: () => {
    get().abortController?.abort();
    set({ messages: [], error: null, isStreaming: false, abortController: null });
  },

  reset: () => {
    get().abortController?.abort();
    set({ messages: [], error: null, isStreaming: false, abortController: null, includeDraftContext: true });
  },
}));
