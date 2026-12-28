import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Check,
  Copy,
  ShieldCheck,
  ChevronRight,
  RotateCcw,
} from 'lucide-react';

interface CinematicHeroProps {
  isDark?: boolean;
}

interface RewriteToken {
  text: string;
  type: 'changed' | 'unchanged' | 'structural';
  synonyms?: string[];
}

interface RewriteMode {
  id: 'standard' | 'academic' | 'executive' | 'creative';
  label: string;
  sourceText: string;
  rewrittenTokens: RewriteToken[];
  meaningScore: number;
  aiDetectionRisk: string;
  readabilityShift: string;
}

const MODES: Record<'standard' | 'academic' | 'executive' | 'creative', RewriteMode> = {
  standard: {
    id: 'standard',
    label: 'Standard',
    sourceText:
      'Because the research team was small and our time was limited, the results were not very good.',
    rewrittenTokens: [
      { text: 'Constrained', type: 'structural' },
      { text: ' by a ', type: 'unchanged' },
      { text: 'small', type: 'unchanged' },
      { text: ' research team and ', type: 'unchanged' },
      { text: 'strictly limited', type: 'changed', synonyms: ['tightly constrained', 'narrow'] },
      { text: ' timelines, the study ', type: 'unchanged' },
      { text: 'outcomes', type: 'changed', synonyms: ['findings', 'results', 'data'] },
      { text: ' failed to ', type: 'unchanged' },
      { text: 'attain', type: 'changed', synonyms: ['reach', 'achieve', 'yield'] },
      { text: ' expected ', type: 'unchanged' },
      { text: 'significance.', type: 'changed', synonyms: ['benchmarks', 'thresholds', 'relevance'] },
    ],
    meaningScore: 99,
    aiDetectionRisk: '0% (Natural cadence)',
    readabilityShift: '+24% Clarity',
  },
  academic: {
    id: 'academic',
    label: 'Academic',
    sourceText:
      'Because the research team was small and our time was limited, the results were not very good.',
    rewrittenTokens: [
      { text: 'Owing to', type: 'structural' },
      { text: ' constrained ', type: 'changed', synonyms: ['restricted', 'limited', 'modest'] },
      { text: 'investigator ', type: 'changed', synonyms: ['researcher', 'author', 'scholar'] },
      { text: 'headcount and ', type: 'changed', synonyms: ['personnel and', 'capacity and'] },
      { text: 'restrictive', type: 'changed', synonyms: ['tight', 'inflexible', 'stringent'] },
      { text: ' project durations, the ', type: 'unchanged' },
      { text: 'empirical', type: 'changed', synonyms: ['experimental', 'observational'] },
      { text: ' findings ', type: 'unchanged' },
      { text: 'demonstrated', type: 'changed', synonyms: ['exhibited', 'displayed', 'yielded'] },
      { text: ' limited ', type: 'unchanged' },
      { text: 'methodological', type: 'changed', synonyms: ['statistical', 'inferential'] },
      { text: ' validity.', type: 'unchanged' },
    ],
    meaningScore: 98,
    aiDetectionRisk: '0% (Peer-review register)',
    readabilityShift: 'Peer-Reviewed Grade',
  },
  executive: {
    id: 'executive',
    label: 'Executive',
    sourceText:
      'Because the research team was small and our time was limited, the results were not very good.',
    rewrittenTokens: [
      { text: 'Strict', type: 'changed', synonyms: ['Rigid', 'Tight', 'Aggressive'] },
      { text: ' milestone deadlines and ', type: 'unchanged' },
      { text: 'resource scarcity', type: 'changed', synonyms: ['under-resourcing', 'budget constraints'] },
      { text: ' fundamentally ', type: 'structural' },
      { text: 'impaired', type: 'changed', synonyms: ['hampered', 'compromised', 'restricted'] },
      { text: ' the initiative’s ', type: 'unchanged' },
      { text: 'delivery metrics', type: 'changed', synonyms: ['output targets', 'key milestones'] },
      { text: ' and target ', type: 'unchanged' },
      { text: 'impact.', type: 'changed', synonyms: ['value', 'yield', 'reach'] },
    ],
    meaningScore: 98,
    aiDetectionRisk: '0% (Direct active voice)',
    readabilityShift: 'High-Impact Brevity',
  },
  creative: {
    id: 'creative',
    label: 'Creative',
    sourceText:
      'Because the research team was small and our time was limited, the results were not very good.',
    rewrittenTokens: [
      { text: 'Working against the clock', type: 'structural' },
      { text: ' with ', type: 'unchanged' },
      { text: 'scarce', type: 'changed', synonyms: ['scant', 'few', 'slender'] },
      { text: ' hands on deck, the experiment ', type: 'unchanged' },
      { text: 'culminated', type: 'changed', synonyms: ['arrived', 'resulted', 'ended'] },
      { text: ' in ', type: 'unchanged' },
      { text: 'sobering', type: 'changed', synonyms: ['underwhelming', 'humbling', 'modest'] },
      { text: ' conclusions.', type: 'unchanged' },
    ],
    meaningScore: 97,
    aiDetectionRisk: '0% (Human idiom)',
    readabilityShift: 'Evocative Flow',
  },
};

const WORDS_TO_ROTATE = [
  { word: 'clarity.', color: '#4a662b', darkColor: '#BAD797' },
  { word: 'authority.', color: '#670626', darkColor: '#e27293' },
  { word: 'precision.', color: '#881337', darkColor: '#fb7185' },
  { word: 'elegance.', color: '#9a4d12', darkColor: '#f3b868' },
];

export const CinematicHero: React.FC<CinematicHeroProps> = ({ isDark = false }) => {
  const navigate = useNavigate();
  const [activeWordIdx, setActiveWordIdx] = useState<number>(0);
  const [currentMode, setCurrentMode] = useState<'standard' | 'academic' | 'executive' | 'creative'>('standard');
  const [copied, setCopied] = useState<boolean>(false);
  const [hoveredSynonym, setHoveredSynonym] = useState<string[] | null>(null);
  const [pinnedSynonym, setPinnedSynonym] = useState<string[] | null>(null);
  const [assetError, setAssetError] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setPrefersReducedMotion(mq.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const activeModeData = MODES[currentMode];
  const fullOutputText = useMemo(
    () => activeModeData.rewrittenTokens.map((t) => t.text).join(''),
    [activeModeData]
  );

  const [paperRaised, setPaperRaised] = useState<boolean>(prefersReducedMotion);
  const [typedCount, setTypedCount] = useState<number>(
    prefersReducedMotion ? fullOutputText.length : 0
  );
  const [runNonce, setRunNonce] = useState<number>(0);
  const timersRef = useRef<number[]>([]);

  const clearAllTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
      window.clearInterval(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    if (prefersReducedMotion) return;
    const timer = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setActiveWordIdx((prev) => (prev + 1) % WORDS_TO_ROTATE.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [prefersReducedMotion]);

  useEffect(() => {
    clearAllTimers();
    setHoveredSynonym(null);
    setPinnedSynonym(null);

    if (prefersReducedMotion) {
      setPaperRaised(true);
      setTypedCount(fullOutputText.length);
      return;
    }

    setPaperRaised(false);
    setTypedCount(0);

    const feedTimer = window.setTimeout(() => {
      setPaperRaised(true);
    }, 60);
    timersRef.current.push(feedTimer);

    const startTypingTimer = window.setTimeout(() => {
      let count = 0;
      const interval = window.setInterval(() => {
        count += 1;
        setTypedCount(count);
        if (count >= fullOutputText.length) {
          window.clearInterval(interval);
        }
      }, 24);
      timersRef.current.push(interval);
    }, 500);
    timersRef.current.push(startTypingTimer);

    return () => {
      clearAllTimers();
    };
  }, [currentMode, runNonce, fullOutputText, prefersReducedMotion]);

  const handleModeSwitch = (modeId: 'standard' | 'academic' | 'executive' | 'creative') => {
    if (modeId === currentMode) {
      setRunNonce((n) => n + 1);
      return;
    }
    setCurrentMode(modeId);
  };

  const handleReplay = () => {
    setRunNonce((n) => n + 1);
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(fullOutputText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const activeWord = WORDS_TO_ROTATE[activeWordIdx];
  const typingProgress = fullOutputText.length > 0 ? Math.min(1, typedCount / fullOutputText.length) : 1;

  const sheetTranslateY = prefersReducedMotion
    ? 0
    : !paperRaised
      ? 104
      : Math.max(0, Math.round(14 * (1 - typingProgress)));

  const visibleTokens = useMemo(() => {
    let remaining = typedCount;
    const result: Array<RewriteToken & { visibleText: string }> = [];
    for (const token of activeModeData.rewrittenTokens) {
      if (remaining <= 0) break;
      if (remaining >= token.text.length) {
        result.push({ ...token, visibleText: token.text });
        remaining -= token.text.length;
      } else {
        result.push({
          ...token,
          visibleText: token.text.slice(0, remaining),
        });
        remaining = 0;
      }
    }
    return result;
  }, [activeModeData, typedCount]);

  return (
    <section className="hero-section">
      {/* Background radial atmosphere */}
      <div
        style={{
          position: 'absolute',
          top: '45%',
          left: '60%',
          transform: 'translate(-50%, -50%)',
          width: 'min(90vw, 820px)',
          height: '460px',
          background: isDark
            ? 'radial-gradient(circle, rgba(103, 6, 38, 0.22) 0%, rgba(23, 19, 20, 0) 70%)'
            : 'radial-gradient(circle, rgba(186, 215, 151, 0.25) 0%, rgba(247, 243, 235, 0) 70%)',
          pointerEvents: 'none',
          zIndex: -1,
        }}
      />

      {/* SIDE-BY-SIDE SPLIT HERO */}
      <div className="hero-split-grid">
        {/* LEFT COLUMN: Editorial Headline, Subheadline, CTAs & Legend */}
        <div className="hero-left-col">
          <div className="editorial-eyebrow-badge" style={{ marginBottom: 'clamp(10px, 1.8vh, 18px)' }}>
            <span>SYNTACTIC INVERSION ENGINE • V2.4</span>
          </div>

          <h1
            className="editorial-headline"
            style={{
              fontSize: 'clamp(30px, min(4.6vw, 6.8vh), 64px)',
              fontWeight: 700,
              lineHeight: 1.06,
              color: 'var(--rb-text)',
              margin: '0 0 clamp(10px, 1.8vh, 16px)',
              letterSpacing: '-0.03em',
              maxWidth: '580px',
            }}
          >
            Say what you mean.{' '}
            <br />
            Only with more{' '}
            <span
              key={activeWord.word}
              className="animate-word-flip"
              style={{
                color: isDark ? activeWord.darkColor : activeWord.color,
                fontStyle: 'italic',
                fontWeight: 700,
              }}
            >
              {activeWord.word}
            </span>
          </h1>

          <p
            style={{
              fontSize: 'clamp(14.5px, min(1.4vw, 2.05vh), 17.5px)',
              lineHeight: 1.58,
              color: 'var(--rb-text-secondary)',
              maxWidth: '520px',
              margin: '0 0 clamp(16px, 2.4vh, 24px)',
            }}
          >
            RewriteBot transforms rough sentences through deep clause restructuring and cadence tuning.
            Your facts, numbers, and voice stay intact — without patchwriting or robotic fluff.
          </p>

          {/* Primary & Secondary CTAs */}
          <div
            className="hero-cta-row"
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '10px',
              marginBottom: 'clamp(14px, 2.2vh, 22px)',
              width: '100%',
            }}
          >
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="hero-cta-btn-primary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '11px 24px',
                borderRadius: '9999px',
                border: 'none',
                background: '#670626',
                color: '#FAF6EF',
                fontSize: '14px',
                fontWeight: 700,
                cursor: 'pointer',
                boxShadow: '0 6px 20px rgba(103, 6, 38, 0.35)',
                transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.transform = 'translateY(-2px)';
                e.currentTarget.style.boxShadow = '0 10px 28px rgba(103, 6, 38, 0.45)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.transform = 'none';
                e.currentTarget.style.boxShadow = '0 6px 20px rgba(103, 6, 38, 0.35)';
              }}
            >
              <span>Launch Studio Free</span>
              <ArrowRight size={15} color="#BAD797" />
            </button>

            <a
              href="#engine"
              className="hero-cta-btn-secondary"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '10px 18px',
                borderRadius: '9999px',
                border: '1px solid var(--rb-border)',
                background: isDark ? 'rgba(37, 31, 32, 0.5)' : 'var(--rb-surface)',
                color: 'var(--rb-text)',
                fontSize: '13.5px',
                fontWeight: 600,
                textDecoration: 'none',
                transition: 'all 0.2s ease',
              }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = 'var(--rb-primary)')}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = 'var(--rb-border)')}
            >
              <span>See Full Capabilities</span>
              <ChevronRight size={14} color="var(--rb-text-muted)" />
            </a>
          </div>

          {/* Compact Color Diff Legend + Trust Line */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              paddingTop: 'clamp(10px, 1.5vh, 14px)',
              borderTop: '1px solid var(--rb-border)',
              maxWidth: '520px',
              width: '100%',
            }}
          >
            <div
              className="hero-cta-row"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                flexWrap: 'wrap',
                fontSize: '11.5px',
                color: 'var(--rb-text-muted)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: isDark ? '#e27293' : '#670626' }} />
                Vocabulary Elevation
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: '#f59e0b' }} />
                Clause Inversion
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'var(--rb-border)' }} />
                Factual Anchor
              </span>
            </div>

            <div
              className="hero-cta-row"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '12px',
                fontWeight: 600,
                color: 'var(--rb-text)',
              }}
            >
              <ShieldCheck size={14} color="#059669" />
              <span>Zero Plagiarism & Fact Preservation • Free Llama 3.3 70B Included</span>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Mode Bar + Compact Cherry Typewriter */}
        <div className="hero-right-col">
          {/* Compact Mode Switcher Bar */}
          <div
            style={{
              padding: '5px 7px',
              marginBottom: '6px',
              borderRadius: '10px',
              background: 'var(--rb-surface)',
              border: '1px solid var(--rb-border)',
              boxShadow: 'var(--rb-shadow-sm)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '4px',
              overflowX: 'auto',
            }}
            className="no-scrollbar"
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '2px', flexShrink: 0 }}>
              {(['standard', 'academic', 'executive', 'creative'] as const).map((modeId) => {
                const isActive = currentMode === modeId;
                return (
                  <button
                    key={modeId}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => handleModeSwitch(modeId)}
                    style={{
                      padding: '4px 7px',
                      borderRadius: '6px',
                      border: 'none',
                      fontSize: '10.5px',
                      fontWeight: isActive ? 700 : 500,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      background: isActive ? (isDark ? '#380d19' : '#670626') : 'transparent',
                      color: isActive ? '#FAF6EF' : 'var(--rb-text-secondary)',
                      transition: 'background-color 0.15s ease, color 0.15s ease',
                    }}
                  >
                    {MODES[modeId].label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleReplay}
              title="Replay typing animation"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '3px 7px',
                borderRadius: '6px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface-cream)',
                color: 'var(--rb-text)',
                fontSize: '10.5px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                flexShrink: 0,
              }}
            >
              <RotateCcw size={10} />
              <span>Replay</span>
            </button>
          </div>

          {!assetError ? (
            <div className="typewriter-stage-shell">
              <div className="typewriter-deck">
                {/* Layer 1: Full Typewriter */}
                <picture style={{ position: 'relative', zIndex: 1, width: '100%', height: '100%', display: 'block' }}>
                  <source srcSet="/hero-typewriter.webp" type="image/webp" />
                  <img
                    src="/hero-typewriter.png"
                    alt="RewriteBot cherry typewriter"
                    width={674}
                    height={558}
                    fetchPriority="high"
                    decoding="async"
                    onError={() => setAssetError(true)}
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'block',
                      objectFit: 'contain',
                      filter: isDark
                        ? 'drop-shadow(0 20px 30px rgba(0, 0, 0, 0.65))'
                        : 'drop-shadow(0 18px 28px rgba(37, 31, 32, 0.22))',
                    }}
                  />
                </picture>

                {/* Layer 2: Animated Rising Cream Paper Sheet */}
                <div className="typewriter-paper-slot">
                  <div
                    className="typewriter-paper-sheet"
                    style={{
                      transform: `translateY(${sheetTranslateY}%)`,
                      opacity: paperRaised ? 1 : 0,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                        marginBottom: '3px',
                        paddingBottom: '3px',
                        borderBottom: '1px solid #e6decb',
                        fontSize: '9px',
                        fontWeight: 700,
                        letterSpacing: '0.06em',
                        textTransform: 'uppercase',
                        color: '#7a6f6b',
                      }}
                    >
                      <span>{activeModeData.label}</span>
                      <span style={{ color: '#047857' }}>
                        {activeModeData.meaningScore}% Preserved
                      </span>
                    </div>

                    <div
                      className="typewriter-input-clamp"
                      title={activeModeData.sourceText}
                      style={{
                        fontSize: '9.5px',
                        lineHeight: 1.3,
                        color: '#7c726f',
                        marginBottom: '4px',
                        fontStyle: 'italic',
                      }}
                    >
                      Input: “{activeModeData.sourceText}”
                    </div>

                    <div
                      className="font-serif"
                      style={{
                        fontSize: 'clamp(11px, min(1.22vw, 1.72vh), 13.2px)',
                        lineHeight: 1.4,
                        color: '#1e191a',
                        minHeight: '36px',
                      }}
                    >
                      “
                      {visibleTokens.map((token, idx) => {
                        if (token.type === 'structural') {
                          return (
                            <span
                              key={idx}
                              style={{
                                background: '#fef3c7',
                                color: '#92400e',
                                padding: '0 2px',
                                borderRadius: '3px',
                                fontWeight: 600,
                              }}
                              title="Subordinate clause inverted to sentence head"
                            >
                              {token.visibleText}
                            </span>
                          );
                        }
                        if (token.type === 'changed') {
                          const isSelected = pinnedSynonym === token.synonyms;
                          return (
                            <span
                              key={idx}
                              style={{
                                background: isSelected ? 'rgba(103, 6, 38, 0.18)' : 'rgba(103, 6, 38, 0.09)',
                                color: '#670626',
                                padding: '0 2px',
                                borderRadius: '3px',
                                fontWeight: 600,
                                cursor: token.synonyms ? 'pointer' : 'default',
                                textDecoration: token.synonyms ? 'underline dotted rgba(103, 6, 38, 0.38)' : 'none',
                                textUnderlineOffset: '2px',
                              }}
                              onMouseEnter={() => token.synonyms && setHoveredSynonym(token.synonyms)}
                              onMouseLeave={() => setHoveredSynonym(null)}
                              onClick={() =>
                                token.synonyms &&
                                setPinnedSynonym((prev) => (prev === token.synonyms ? null : token.synonyms || null))
                              }
                              title={
                                token.synonyms
                                  ? `Synonyms: ${token.synonyms.join(', ')}`
                                  : undefined
                              }
                            >
                              {token.visibleText}
                            </span>
                          );
                        }
                        return <span key={idx}>{token.visibleText}</span>;
                      })}
                      {typedCount >= fullOutputText.length ? '”' : ''}
                      <span className="typewriter-caret" aria-hidden="true" />
                    </div>

                    <div
                      style={{
                        marginTop: '8px',
                        paddingTop: '6px',
                        borderTop: '1px dashed #dcd2bf',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '6px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <span style={{ fontSize: '9.5px', color: '#5a5052', fontWeight: 500 }}>
                        {hoveredSynonym || pinnedSynonym
                          ? `Synonyms: ${(hoveredSynonym || pinnedSynonym)!.join(' • ')}`
                          : activeModeData.readabilityShift}
                      </span>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                        <button
                          type="button"
                          onClick={handleCopy}
                          style={{
                            background: '#ffffff',
                            border: '1px solid #d7cdbb',
                            borderRadius: '5px',
                            padding: '2px 7px',
                            color: copied ? '#047857' : '#251f20',
                            cursor: 'pointer',
                            fontSize: '10px',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          {copied ? <Check size={10} /> : <Copy size={10} />}
                          <span>{copied ? 'Copied' : 'Copy'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => navigate('/app')}
                          style={{
                            background: '#670626',
                            border: 'none',
                            borderRadius: '5px',
                            padding: '3px 8px',
                            color: '#FAF6EF',
                            cursor: 'pointer',
                            fontSize: '10px',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                          }}
                        >
                          <span>Studio</span>
                          <ArrowRight size={10} color="#BAD797" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Layer 3: Platen Bail Bar Foreground Mask */}
                <picture
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 3,
                    width: '100%',
                    height: '100%',
                    display: 'block',
                    pointerEvents: 'none',
                  }}
                >
                  <source srcSet="/hero-typewriter-front.webp" type="image/webp" />
                  <img
                    src="/hero-typewriter-front.png"
                    alt=""
                    aria-hidden="true"
                    width={674}
                    height={558}
                    fetchPriority="high"
                    decoding="async"
                    style={{
                      width: '100%',
                      height: '100%',
                      display: 'block',
                      objectFit: 'contain',
                      pointerEvents: 'none',
                    }}
                  />
                </picture>
              </div>
            </div>
          ) : (
            <div
              style={{
                padding: '20px',
                borderRadius: '14px',
                background: 'var(--rb-surface)',
                border: '1px solid var(--rb-border)',
              }}
            >
              <p className="font-serif" style={{ fontSize: '16px', color: 'var(--rb-text)', margin: 0 }}>
                “{fullOutputText}”
              </p>
            </div>
          )}
        </div>
      </div>

      {/* BOTTOM SCROLL INDICATOR */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          marginTop: 'clamp(8px, 1.5vh, 18px)',
        }}
      >
        <a
          href="#engine"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            textDecoration: 'none',
            color: 'var(--rb-text-muted)',
            fontSize: '10.5px',
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            transition: 'color 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--rb-primary)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--rb-text-muted)')}
        >
          <span>Explore Architecture & Features</span>
          <span style={{ fontSize: '12px' }}>↓</span>
        </a>
      </div>
    </section>
  );
};
