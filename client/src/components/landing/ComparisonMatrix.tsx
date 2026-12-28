import React, { useState } from 'react';
import { Check, X, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type ComparisonCategory = 'All' | 'Writing Engine' | 'Models & Privacy' | 'Cost';

interface ComparisonRow {
  category: Exclude<ComparisonCategory, 'All'>;
  feature: string;
  description: string;
  traditional: string;
  rewriteBot: string;
}

const COMPARISON_DATA: ComparisonRow[] = [
  {
    category: 'Writing Engine',
    feature: 'Clause-level restructuring',
    description: 'Rearranges sentence hierarchy and flow instead of swapping isolated synonyms.',
    traditional: 'Word-level synonym substitution',
    rewriteBot: 'Syntactic clause inversion & cadence control',
  },
  {
    category: 'Writing Engine',
    feature: 'Term & citation lock',
    description: 'Protects technical terms, formulas, and legal or brand names verbatim.',
    traditional: 'Capped or locked behind paid tiers',
    rewriteBot: 'Unlimited Freeze Words included free',
  },
  {
    category: 'Writing Engine',
    feature: 'Originality & human score',
    description: 'Measures burstiness, AI phrasing triggers, and originality with 1-click fixes.',
    traditional: 'Separate paid tool or basic scan',
    rewriteBot: 'Built-in Guard audit + Auto-Humanize',
  },
  {
    category: 'Models & Privacy',
    feature: 'Built-in free tier + BYOK',
    description: 'Start immediately without setup or connect any frontier API key you already own.',
    traditional: 'Single closed black-box model',
    rewriteBot: 'Free Llama 3.3 70B (25/day) + OpenAI, Claude, Groq, Gemini',
  },
  {
    category: 'Models & Privacy',
    feature: 'Local offline privacy',
    description: 'Keep sensitive research and internal drafts completely on your own workstation.',
    traditional: 'Cloud upload required for all drafts',
    rewriteBot: '100% local Ollama execution supported',
  },
  {
    category: 'Models & Privacy',
    feature: 'Multi-mode & writing toolkit',
    description: 'Compare modes side-by-side alongside grammar, summarization, and translation.',
    traditional: 'Single output pane & restricted modes',
    rewriteBot: '9 modes, split compare & full AI toolkit',
  },
  {
    category: 'Cost',
    feature: 'Platform subscription fee',
    description: 'Recurring annual fees required to unlock full-length rewrites and modes.',
    traditional: '$99.95 / year recurring lock-in',
    rewriteBot: '$0.00 / forever (Free tier + BYOK)',
  },
];

const CATEGORIES: ComparisonCategory[] = ['All', 'Writing Engine', 'Models & Privacy', 'Cost'];

interface ComparisonMatrixProps {
  isDark?: boolean;
}

export const ComparisonMatrix: React.FC<ComparisonMatrixProps> = ({ isDark = false }) => {
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<ComparisonCategory>('All');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const visibleRows =
    selectedCategory === 'All'
      ? COMPARISON_DATA
      : COMPARISON_DATA.filter((row) => row.category === selectedCategory);

  return (
    <section
      id="compare"
      style={{
        padding: 'clamp(44px, 6vw, 68px) 16px',
        maxWidth: '1240px',
        margin: '0 auto',
      }}
    >
      {/* Header + Filter Controls */}
      <div
        style={{
          maxWidth: '780px',
          margin: '0 auto 32px',
          textAlign: 'center',
        }}
      >
        <div className="editorial-eyebrow-badge" style={{ marginBottom: '14px' }}>
          <span>ARCHITECTURAL COMPARISON</span>
        </div>
        <h2
          className="editorial-headline"
          style={{
            fontSize: 'clamp(30px, 4.3vw, 46px)',
            fontWeight: 700,
            color: 'var(--rb-text)',
            margin: '0 auto 12px',
          }}
        >
          Why writers switch to RewriteBot.
        </h2>
        <p
          style={{
            fontSize: '16px',
            color: 'var(--rb-text-secondary)',
            lineHeight: 1.6,
            margin: '0 auto 24px',
            maxWidth: '600px',
          }}
        >
          Compare real writing capability, model ownership, and cost—with zero artificial word caps or subscription paywalls.
        </p>

        {/* Category Filter Tabs */}
        <div
          style={{
            display: 'inline-flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '6px',
            padding: '5px',
            borderRadius: '10px',
            background: 'var(--rb-surface-cream)',
            border: '1px solid var(--rb-border)',
          }}
        >
          {CATEGORIES.map((category) => {
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedCategory(category)}
                style={{
                  padding: '6px 14px',
                  borderRadius: '7px',
                  border: 'none',
                  fontSize: '12.5px',
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                  background: active
                    ? isDark
                      ? 'var(--rb-accent)'
                      : 'var(--rb-primary)'
                    : 'transparent',
                  color: active ? (isDark ? '#171314' : '#ffffff') : 'var(--rb-text-secondary)',
                  transition: 'background-color 0.15s ease, color 0.15s ease',
                }}
              >
                {category}
              </button>
            );
          })}
        </div>
      </div>

      {/* Desktop Highlighted Two-Column Ledger */}
      <div
        className="hide-on-mobile"
        style={{
          borderRadius: '14px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface)',
          overflow: 'hidden',
          boxShadow: 'var(--rb-shadow-sm)',
        }}
      >
        {/* Table Column Header */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(240px, 2fr) minmax(180px, 1.3fr) minmax(220px, 1.7fr)',
            borderBottom: '1px solid var(--rb-border)',
            background: 'var(--rb-surface-cream)',
            fontSize: '11px',
            fontWeight: 700,
            color: 'var(--rb-text-muted)',
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
          }}
        >
          <div style={{ padding: '16px 20px' }}>Capability</div>
          <div style={{ padding: '16px 20px', borderLeft: '1px solid var(--rb-border-light)' }}>
            Typical Paraphrasers
          </div>
          <div
            style={{
              padding: '16px 20px',
              borderLeft: '1px solid var(--rb-border-light)',
              background: isDark ? 'rgba(186, 215, 151, 0.08)' : 'rgba(103, 6, 38, 0.04)',
              color: isDark ? '#BAD797' : '#670626',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <span>RewriteBot Studio</span>
            <span
              style={{
                fontSize: '10px',
                padding: '2px 7px',
                borderRadius: '999px',
                background: isDark ? '#BAD797' : '#670626',
                color: isDark ? '#171314' : '#ffffff',
                fontWeight: 700,
              }}
            >
              Free + BYOK
            </span>
          </div>
        </div>

        {/* Rows */}
        <div key={selectedCategory} className="stage-swap-in">
          {visibleRows.map((row, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={row.feature}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(240px, 2fr) minmax(180px, 1.3fr) minmax(220px, 1.7fr)',
                  borderBottom: idx < visibleRows.length - 1 ? '1px solid var(--rb-border-light)' : 'none',
                  background: isHovered
                    ? isDark
                      ? 'rgba(255, 255, 255, 0.02)'
                      : 'rgba(103, 6, 38, 0.02)'
                    : 'transparent',
                  transition: 'background 0.15s ease',
                }}
              >
                <div style={{ padding: '16px 20px' }}>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: 'var(--rb-text)' }}>
                    {row.feature}
                  </div>
                  <div style={{ fontSize: '12.5px', color: 'var(--rb-text-muted)', marginTop: '3px', lineHeight: 1.45 }}>
                    {row.description}
                  </div>
                </div>

                <div
                  style={{
                    padding: '16px 20px',
                    borderLeft: '1px solid var(--rb-border-light)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    color: 'var(--rb-text-secondary)',
                    fontSize: '13px',
                  }}
                >
                  <X size={14} color="#b91c1c" style={{ flexShrink: 0 }} />
                  <span>{row.traditional}</span>
                </div>

                <div
                  style={{
                    padding: '16px 20px',
                    borderLeft: '1px solid var(--rb-border-light)',
                    background: isDark ? 'rgba(186, 215, 151, 0.05)' : 'rgba(103, 6, 38, 0.025)',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    color: isDark ? '#BAD797' : '#14532d',
                    fontSize: '13px',
                    fontWeight: 600,
                  }}
                >
                  <Check size={15} color={isDark ? '#BAD797' : '#15803d'} style={{ flexShrink: 0 }} />
                  <span>{row.rewriteBot}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Cards */}
      <div className="show-on-mobile-block" style={{ display: 'none' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {visibleRows.map((row) => (
            <div
              key={row.feature}
              style={{
                padding: '16px',
                borderRadius: '12px',
                background: 'var(--rb-surface)',
                border: '1px solid var(--rb-border)',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <span style={{ fontWeight: 700, fontSize: '14.5px', color: 'var(--rb-text)' }}>
                    {row.feature}
                  </span>
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      color: isDark ? '#BAD797' : '#670626',
                      background: isDark ? 'rgba(186, 215, 151, 0.14)' : 'rgba(103, 6, 38, 0.08)',
                      padding: '2px 7px',
                      borderRadius: '999px',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {row.category}
                  </span>
                </div>
                <p style={{ fontSize: '12.5px', color: 'var(--rb-text-muted)', margin: '4px 0 0', lineHeight: 1.45 }}>
                  {row.description}
                </p>
              </div>

              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: isDark ? 'rgba(239, 68, 68, 0.08)' : '#fef2f2',
                  border: '1px solid rgba(239, 68, 68, 0.2)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12px',
                  color: 'var(--rb-text-secondary)',
                }}
              >
                <X size={14} color="#b91c1c" style={{ flexShrink: 0 }} />
                <span>{row.traditional}</span>
              </div>

              <div
                style={{
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: isDark ? 'rgba(186, 215, 151, 0.1)' : '#f0fdf4',
                  border: isDark ? '1px solid rgba(186, 215, 151, 0.25)' : '1px solid #bbf7d0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  fontSize: '12.5px',
                  color: isDark ? '#BAD797' : '#14532d',
                  fontWeight: 600,
                }}
              >
                <Check size={14} color={isDark ? '#BAD797' : '#15803d'} style={{ flexShrink: 0 }} />
                <span>{row.rewriteBot}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom 3-Year Cost & Launch Callout */}
      <div
        style={{
          marginTop: '18px',
          padding: '18px 22px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface-cream)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
        }}
      >
        <div>
          <div style={{ fontSize: '14px', fontWeight: 700, color: 'var(--rb-text)' }}>
            3-Year Platform Cost: <span style={{ color: isDark ? '#BAD797' : '#15803d' }}>$0.00</span> vs. $299.85
          </div>
          <div style={{ fontSize: '13px', color: 'var(--rb-text-secondary)', marginTop: '2px' }}>
            Start immediately with 25 daily free rewrites on Llama 3.3 70B, or connect your own key / local Ollama.
          </div>
        </div>

        <button
          onClick={() => navigate('/app')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '10px 20px',
            borderRadius: '8px',
            border: '1px solid rgba(247, 243, 235, 0.15)',
            background: '#670626',
            color: '#F7F3EB',
            fontSize: '13px',
            fontWeight: 600,
            cursor: 'pointer',
            boxShadow: '0 4px 14px rgba(103, 6, 38, 0.3)',
            transition: 'background 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = '#52041e')}
          onMouseLeave={(e) => (e.currentTarget.style.background = '#670626')}
        >
          <span>Launch Studio Free</span>
          <ArrowRight size={14} color="#BAD797" />
        </button>
      </div>
    </section>
  );
};
