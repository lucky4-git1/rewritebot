import React, { FormEvent, useEffect, useRef, useState } from 'react';
import {
  ArrowDownToLine,
  Check,
  Copy,
  FilePlus2,
  Maximize2,
  MessageSquarePlus,
  Minimize2,
  Minus,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { CoWriterChatInput } from '@rewritebot/shared';
import { useCoWriterStore } from '../../stores/coWriterStore';

export interface CoWriterDrawerProps {
  open: boolean;
  onClose: () => void;
  draftText: string;
  providerId: string;
  modelId: string;
  onInsertInput: (text: string) => void;
  onAppendOutput: (text: string) => void;
  onQuotaCheck?: () => void;
  isDark?: boolean;
  isMinimized?: boolean;
  isExpanded?: boolean;
  onToggleMinimize?: () => void;
  onToggleExpand?: () => void;
}

const QUICK_PROMPTS: Array<{
  label: string;
  action: NonNullable<CoWriterChatInput['quickAction']>;
  prompt: string;
}> = [
  {
    label: 'Outline',
    action: 'outline',
    prompt: 'Create a clear, structured section-by-section outline based on my current draft.',
  },
  {
    label: 'Continue',
    action: 'continue',
    prompt: 'Write the next natural paragraph continuing directly from my current draft.',
  },
  {
    label: 'Critique',
    action: 'critique',
    prompt: 'Review my draft for logical gaps, weak transitions, and places to make it sharper.',
  },
  {
    label: 'Stronger Hook',
    action: 'strengthen',
    prompt: 'Suggest 2 stronger, engaging opening sentences that fit my draft.',
  },
];

export const CoWriterDrawer: React.FC<CoWriterDrawerProps> = ({
  open,
  onClose,
  draftText,
  providerId,
  modelId,
  onInsertInput,
  onAppendOutput,
  onQuotaCheck,
  isDark = false,
  isMinimized = false,
  isExpanded = false,
  onToggleMinimize,
  onToggleExpand,
}) => {
  const {
    messages,
    isStreaming,
    includeDraftContext,
    error,
    setIncludeDraftContext,
    sendMessage,
    stopStreaming,
    clearMessages,
  } = useCoWriterStore();

  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages.length, messages[messages.length - 1]?.content]);

  if (!open) return null;

  const triggerSend = async (
    text: string,
    action: CoWriterChatInput['quickAction'] = 'chat'
  ) => {
    if (!providerId || !modelId) return;
    await sendMessage({
      prompt: text,
      quickAction: action,
      documentContext: draftText,
      providerId,
      modelId,
      onTokenComplete: onQuotaCheck,
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const val = input.trim();
    if (!val || isStreaming) return;
    setInput('');
    await triggerSend(val, 'chat');
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard permissions error
    }
  };

  if (isMinimized) {
    return (
      <aside
        aria-label="AI Chat Co-Writer (Minimized)"
        className="cowriter-drawer-panel workspace-pane-minimized"
        onClick={onToggleMinimize}
        title="Restore AI Co-Writer panel"
        style={{
          borderLeft: '1px solid var(--rb-border)',
          background: 'var(--rb-surface-cream)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 6px',
          cursor: 'pointer',
          minHeight: 0,
          overflow: 'hidden',
          zIndex: 250,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
          <span
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '7px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <MessageSquarePlus size={15} color={isDark ? '#c4b5fd' : '#6d28d9'} />
          </span>
          <span
            style={{
              writingMode: 'vertical-rl',
              transform: 'rotate(180deg)',
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              color: 'var(--rb-text-secondary)',
              whiteSpace: 'nowrap',
            }}
          >
            AI Co-Writer
          </span>
        </div>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          title="Close Co-Writer"
          aria-label="Close Co-Writer"
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '6px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface)',
            color: 'var(--rb-text-muted)',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <X size={14} />
        </button>
      </aside>
    );
  }

  return (
    <aside
      aria-label="AI Chat Co-Writer"
      className="cowriter-drawer-panel"
      style={{
        width: '365px',
        maxWidth: '100vw',
        flexShrink: 0,
        borderLeft: '1px solid var(--rb-border)',
        background: 'var(--rb-surface)',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflow: 'hidden',
        zIndex: 250,
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '12px 14px',
          borderBottom: '1px solid var(--rb-border)',
          background: 'var(--rb-surface-cream)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <MessageSquarePlus size={16} color={isDark ? '#c4b5fd' : '#6d28d9'} />
          <span style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--rb-text)' }}>
            AI Co-Writer
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          {messages.length > 0 && (
            <button
              type="button"
              onClick={clearMessages}
              title="Clear chat history"
              aria-label="Clear chat history"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface)',
                color: 'var(--rb-text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Trash2 size={13} />
            </button>
          )}
          {onToggleMinimize && (
            <button
              type="button"
              className="hide-on-mobile"
              onClick={onToggleMinimize}
              title="Minimize Co-Writer panel"
              aria-label="Minimize Co-Writer panel"
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface)',
                color: 'var(--rb-text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              <Minus size={13} />
            </button>
          )}
          {onToggleExpand && (
            <button
              type="button"
              className="hide-on-mobile"
              onClick={onToggleExpand}
              title={isExpanded ? 'Restore split panels' : 'Expand Co-Writer full width'}
              aria-label={isExpanded ? 'Restore split panels' : 'Expand Co-Writer full width'}
              style={{
                width: '28px',
                height: '28px',
                borderRadius: '6px',
                border: '1px solid var(--rb-border)',
                background: isExpanded ? 'var(--rb-primary-light)' : 'var(--rb-surface)',
                color: isExpanded ? 'var(--rb-primary)' : 'var(--rb-text-muted)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {isExpanded ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Close Co-Writer"
            aria-label="Close Co-Writer"
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '6px',
              border: 'none',
              background: 'transparent',
              color: 'var(--rb-text-muted)',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Draft Context Toggle & Quick Chips */}
      <div
        style={{
          padding: '10px 14px',
          borderBottom: '1px solid var(--rb-border-light)',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
          background: 'var(--rb-surface)',
        }}
      >
        <label
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11.5px',
            color: 'var(--rb-text-secondary)',
            cursor: 'pointer',
          }}
        >
          <span>Use active Studio text as context</span>
          <input
            type="checkbox"
            checked={includeDraftContext}
            onChange={(e) => setIncludeDraftContext(e.target.checked)}
            style={{ accentColor: '#670626', cursor: 'pointer' }}
          />
        </label>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp.action}
              type="button"
              disabled={isStreaming || !providerId}
              onClick={() => triggerSend(qp.prompt, qp.action)}
              style={{
                padding: '4px 9px',
                borderRadius: '999px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface-cream)',
                color: 'var(--rb-text)',
                fontSize: '11px',
                fontWeight: 600,
                cursor: isStreaming || !providerId ? 'not-allowed' : 'pointer',
                opacity: isStreaming || !providerId ? 0.6 : 1,
              }}
            >
              {qp.label}
            </button>
          ))}
        </div>
      </div>

      {/* Messages Feed */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '14px',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
          overscrollBehavior: 'contain',
        }}
      >
        {messages.length === 0 ? (
          <div
            style={{
              margin: 'auto 0',
              textAlign: 'center',
              padding: '20px 10px',
              color: 'var(--rb-text-muted)',
              fontSize: '12.5px',
              lineHeight: 1.6,
            }}
          >
            <div
              style={{
                width: '40px',
                height: '40px',
                borderRadius: '12px',
                background: 'var(--rb-surface-cream)',
                border: '1px solid var(--rb-border)',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '10px',
                color: '#670626',
              }}
            >
              <Sparkles size={18} />
            </div>
            <div style={{ fontWeight: 700, color: 'var(--rb-text)', marginBottom: '4px' }}>
              Draft &amp; Refine Side-by-Side
            </div>
            Ask Co-Writer to brainstorm outlines, continue paragraphs, or critique your draft—then insert straight into Studio.
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                style={{
                  alignSelf: isUser ? 'flex-end' : 'stretch',
                  maxWidth: isUser ? '86%' : '100%',
                  borderRadius: '12px',
                  padding: '10px 12px',
                  background: isUser
                    ? '#670626'
                    : 'var(--rb-surface-cream)',
                  color: isUser ? '#FAF6EF' : 'var(--rb-text)',
                  border: isUser ? 'none' : '1px solid var(--rb-border)',
                  fontSize: '13px',
                  lineHeight: 1.55,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {msg.content || (isStreaming ? 'Thinking…' : '')}

                {!isUser && msg.content && (
                  <div
                    style={{
                      marginTop: '10px',
                      paddingTop: '8px',
                      borderTop: '1px solid var(--rb-border-light)',
                      display: 'flex',
                      flexWrap: 'wrap',
                      gap: '6px',
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => onInsertInput(msg.content)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: '1px solid var(--rb-primary-border)',
                        background: 'var(--rb-primary-light)',
                        color: 'var(--rb-primary)',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <ArrowDownToLine size={11} /> To Input
                    </button>

                    <button
                      type="button"
                      onClick={() => onAppendOutput(msg.content)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: '1px solid var(--rb-border)',
                        background: 'var(--rb-surface)',
                        color: 'var(--rb-text-secondary)',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      <FilePlus2 size={11} /> Append Output
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopy(msg.id, msg.content)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '4px 8px',
                        borderRadius: '6px',
                        border: '1px solid var(--rb-border)',
                        background: 'var(--rb-surface)',
                        color: 'var(--rb-text-secondary)',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {copiedId === msg.id ? <Check size={11} color="#16a34a" /> : <Copy size={11} />}
                      <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}

        {error && (
          <div
            style={{
              padding: '8px 10px',
              borderRadius: '8px',
              background: 'rgba(220, 38, 38, 0.1)',
              border: '1px solid rgba(220, 38, 38, 0.35)',
              color: '#dc2626',
              fontSize: '12px',
            }}
          >
            {error}
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Prompt Composer */}
      <form
        onSubmit={handleSubmit}
        style={{
          padding: '10px 12px',
          borderTop: '1px solid var(--rb-border)',
          background: 'var(--rb-surface-cream)',
          display: 'flex',
          alignItems: 'flex-end',
          gap: '8px',
        }}
      >
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              handleSubmit(e as any);
            }
          }}
          placeholder={providerId ? 'Ask Co-Writer anything about your draft…' : 'Select an AI provider first'}
          disabled={!providerId}
          style={{
            flex: 1,
            resize: 'none',
            borderRadius: '10px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface)',
            color: 'var(--rb-text)',
            padding: '8px 10px',
            fontSize: '13px',
            lineHeight: 1.45,
            outline: 'none',
            fontFamily: 'inherit',
          }}
        />
        {isStreaming ? (
          <button
            type="button"
            onClick={stopStreaming}
            title="Stop generating"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              border: 'none',
              background: '#dc2626',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Square size={14} />
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim() || !providerId}
            title="Send prompt"
            style={{
              width: '38px',
              height: '38px',
              borderRadius: '10px',
              border: 'none',
              background: input.trim() && providerId ? '#670626' : 'var(--rb-border)',
              color: '#FAF6EF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: input.trim() && providerId ? 'pointer' : 'not-allowed',
              flexShrink: 0,
            }}
          >
            <Send size={15} />
          </button>
        )}
      </form>
    </aside>
  );
};
