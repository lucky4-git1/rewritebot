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
  { word: 'clarity.', color: '#6e8d4a', darkColor: '#BAD797' },
  { word: 'authority.', color: '#670626', darkColor: '#e27293' },
  { word: 'precision.', color: '#1d4ed8', darkColor: '#60a5fa' },
  { word: 'elegance.', color: '#b45309', darkColor: '#f59e0b' },
];

export const CinematicHero: React.FC<CinematicHeroProps> = ({ isDark = false }) => {
  const navigate = useNavigate();
  const [activeWordIdx, setActiveWordIdx] = useState<number>(0);
  const [currentMode, setCurrentMode] = useState<'standard' | 'academic' | 'executive' | 'creative'>('standard');
  const [copied, setCopied] = useState<boolean>(false);
  const [hoveredSynonym, setHoveredSynonym] = useState<string[] | null>(null);
  const [assetError, setAssetError] = useState<boolean>(false);

  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const activeModeData = MODES[currentMode];
  const fullOutputText = useMemo(
    () => activeModeData.rewrittenTokens.map((t) => t.text).join(''),
    [activeModeData]
  );

  // Typewriter sheet animation state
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

  // Rotating Word in Headline
  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveWordIdx((prev) => (prev + 1) % WORDS_TO_ROTATE.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, []);

  // Paper feed + character-by-character typing loop
  useEffect(() => {
    clearAllTimers();
    setHoveredSynonym(null);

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
    }, 520);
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
  const isTyping = !prefersReducedMotion && typedCount < fullOutputText.length;

  // Paper rises smoothly from hidden inside platen -> peeking -> fully fed as lines type
  const sheetTranslateY = prefersReducedMotion
    ? 0
    : !paperRaised
      ? 104
      : Math.max(0, Math.round(16 * (1 - typingProgress)));

  // Keypress micro-jiggle only while typing
  const deckBounceY = isTyping && typedCount % 2 === 1 ? 0.8 : 0;

  // Slice rewrittenTokens cleanly up to `typedCount` characters
  const visibleTokens = useMemo(() => {
    let remaining = typedCount;
    const result: Array<RewriteToken & { visibleText: string; isComplete: boolean }> = [];
    for (const token of activeModeData.rewrittenTokens) {
      if (remaining <= 0) break;
      if (remaining >= token.text.length) {
        result.push({ ...token, visibleText: token.text, isComplete: true });
        remaining -= token.text.length;
      } else {
        result.push({
          ...token,
          visibleText: token.text.slice(0, remaining),
          isComplete: false,
        });
        remaining = 0;
      }
    }
    return result;
  }, [activeModeData, typedCount]);

  return (
    <section
      style={{
        position: 'relative',
        minHeight: 'calc(100vh - 72px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 'clamp(28px, 4.5vw, 56px) 18px clamp(36px, 5vw, 64px)',
        maxWidth: '1240px',
        margin: '0 auto',
        zIndex: 1,
        boxSizing: 'border-box',
      }}
    >
      {/* Background radial atmosphere */}
      <div
        style={{
          position: 'absolute',
          top: '30%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          width: 'min(90vw, 800px)',
          height: '450px',
          background: isDark
            ? 'radial-gradient(circle, rgba(103, 6, 38, 0.22) 0%, rgba(23, 19, 20, 0) 70%)'
            : 'radial-gradient(circle, rgba(186, 215, 151, 0.25) 0%, rgba(247, 243, 235, 0) 70%)',
          pointerEvents: 'none',
          zIndex: -1,
        }}
      />

      {/* TOP: Eyebrow Badge */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          alignItems: 'center',
          marginBottom: '18px',
        }}
      >
        <div className="editorial-eyebrow-badge">
          <span>SYNTACTIC INVERSION ENGINE • V2.4 • ZERO TURNITIN FLAGS</span>
        </div>
      </div>

      {/* CENTER: Headline & CTAs */}
      <div
        style={{
          textAlign: 'center',
          maxWidth: '920px',
          margin: '0 auto 24px',
        }}
      >
        <h1
          className="editorial-headline"
          style={{
            fontSize: 'clamp(36px, 5.6vw, 74px)',
            fontWeight: 700,
            lineHeight: 1.06,
            color: 'var(--rb-text)',
            margin: '0 0 16px',
            letterSpacing: '-0.03em',
          }}
        >
          Say what you mean.{' '}
          <br className="hide-on-mobile" />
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
            fontSize: 'clamp(15.5px, 1.8vw, 18.5px)',
            lineHeight: 1.6,
            color: 'var(--rb-text-secondary)',
            maxWidth: '660px',
            margin: '0 auto 26px',
          }}
        >
          RewriteBot transforms rough sentences through deep clause restructuring and cadence tuning.
          Your facts, numbers, and personal voice stay intact — without patchwriting or robotic fluff.
        </p>

        {/* Action Button Row */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexWrap: 'wrap',
            gap: '14px',
            marginBottom: '26px',
            width: '100%',
          }}
        >
          <button
            onClick={() => navigate('/app')}
            className="hero-cta-btn-primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '13px 28px',
              borderRadius: '9999px',
              border: 'none',
              background: '#670626',
              color: '#FAF6EF',
              fontSize: '14.5px',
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
              padding: '12px 22px',
              borderRadius: '9999px',
              border: '1px solid var(--rb-border)',
              background: isDark ? 'rgba(37, 31, 32, 0.5)' : 'var(--rb-surface)',
              color: 'var(--rb-text)',
              fontSize: '14px',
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
      </div>

      {/* MODE CONTROLS & TELEMETRY STRIP ABOVE TYPEWRITER */}
      <div
        style={{
          width: '100%',
          maxWidth: '720px',
          margin: '0 auto 14px',
          padding: '10px 14px',
          borderRadius: '14px',
          background: 'var(--rb-surface)',
          border: '1px solid var(--rb-border)',
          boxShadow: 'var(--rb-shadow-sm)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '5px', flexWrap: 'wrap' }}>
          {(['standard', 'academic', 'executive', 'creative'] as const).map((modeId) => {
            const isActive = currentMode === modeId;
            return (
              <button
                key={modeId}
                onClick={() => handleModeSwitch(modeId)}
                style={{
                  padding: '6px 12px',
                  borderRadius: '8px',
                  border: 'none',
                  fontSize: '12.5px',
                  fontWeight: isActive ? 700 : 500,
                  cursor: 'pointer',
                  background: isActive ? (isDark ? '#380d19' : '#670626') : 'transparent',
                  color: isActive ? '#FAF6EF' : 'var(--rb-text-secondary)',
                  boxShadow: isActive ? '0 2px 8px rgba(103, 6, 38, 0.25)' : 'none',
                  transition: 'all 0.15s ease',
                }}
              >
                {MODES[modeId].label}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <span
            style={{
              fontSize: '11px',
              fontWeight: 700,
              padding: '3px 9px',
              borderRadius: '9999px',
              background: isDark ? 'rgba(186, 215, 151, 0.15)' : '#f2f8eb',
              color: isDark ? '#BAD797' : '#3b6f28',
              border: '1px solid rgba(186, 215, 151, 0.4)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
            }}
          >
            <Check size={11} /> {activeModeData.meaningScore}% Meaning
          </span>

          <button
            onClick={handleReplay}
            title="Replay typing animation"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px',
              padding: '5px 10px',
              borderRadius: '8px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface-cream)',
              color: 'var(--rb-text)',
              fontSize: '11.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <RotateCcw size={11} />
            <span>Replay</span>
          </button>
        </div>
      </div>

      {/* TYPEWRITER HERO CENTERPIECE (Paper Feeds Up From Platen & Types Hero Text) */}
      {!assetError ? (
        <div className="typewriter-stage-shell">
          <div
            className="typewriter-deck"
            style={{
              transform: `translateY(${deckBounceY}px)`,
              transition: 'transform 60ms linear',
            }}
          >
            {/* Layer 1: Typewriter Back & Full Body */}
            <img
              src="/hero-typewriter.png"
              alt="RewriteBot cherry typewriter"
              onError={() => setAssetError(true)}
              style={{
                position: 'relative',
                zIndex: 1,
                width: '100%',
                height: '100%',
                display: 'block',
                objectFit: 'contain',
                filter: isDark
                  ? 'drop-shadow(0 26px 38px rgba(0, 0, 0, 0.65))'
                  : 'drop-shadow(0 22px 34px rgba(37, 31, 32, 0.22))',
              }}
            />

            {/* Layer 2: Rising Cream Paper Sheet Clipped At Platen Slot */}
            <div className="typewriter-paper-slot">
              <div
                className="typewriter-paper-sheet"
                style={{
                  transform: `translateY(${sheetTranslateY}%)`,
                  opacity: paperRaised ? 1 : 0,
                }}
              >
                {/* Paper Draft Top Note */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                    marginBottom: '6px',
                    paddingBottom: '6px',
                    borderBottom: '1px solid #e6decb',
                    fontSize: '10px',
                    fontWeight: 700,
                    letterSpacing: '0.07em',
                    textTransform: 'uppercase',
                    color: '#7a6f6b',
                  }}
                >
                  <span>{activeModeData.label} Rewrite</span>
                  <span style={{ color: '#059669' }}>{activeModeData.readabilityShift}</span>
                </div>

                {/* Faint Muted Source Context */}
                <div
                  style={{
                    fontSize: 'clamp(11px, 1.4vw, 12px)',
                    lineHeight: 1.45,
                    color: '#7c726f',
                    marginBottom: '8px',
                    fontStyle: 'italic',
                  }}
                >
                  Input: “{activeModeData.sourceText}”
                </div>

                {/* Live Typed Restructured Output */}
                <div
                  className="font-serif"
                  style={{
                    fontSize: 'clamp(12.5px, 2vw, 16px)',
                    lineHeight: 1.56,
                    color: '#1e191a',
                    minHeight: '56px',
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
                            padding: '1px 3px',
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
                      return (
                        <span
                          key={idx}
                          style={{
                            background: 'rgba(103, 6, 38, 0.09)',
                            color: '#670626',
                            padding: '1px 3px',
                            borderRadius: '3px',
                            fontWeight: 600,
                            cursor: token.synonyms ? 'pointer' : 'default',
                          }}
                          onMouseEnter={() => token.synonyms && setHoveredSynonym(token.synonyms)}
                          onMouseLeave={() => setHoveredSynonym(null)}
                          title={
                            token.synonyms
                              ? `Alternative synonyms: ${token.synonyms.join(', ')}`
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

                {/* Paper Bottom Quick Actions */}
                <div
                  style={{
                    marginTop: '10px',
                    paddingTop: '8px',
                    borderTop: '1px dashed #dcd2bf',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '8px',
                  }}
                >
                  <span style={{ fontSize: '10.5px', color: '#6b6260', fontWeight: 500 }}>
                    {hoveredSynonym ? (
                      <span style={{ color: '#670626', fontWeight: 600 }}>
                        Synonyms: {hoveredSynonym.join(' • ')}
                      </span>
                    ) : (
                      activeModeData.aiDetectionRisk
                    )}
                  </span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <button
                      onClick={handleCopy}
                      style={{
                        background: '#ffffff',
                        border: '1px solid #d7cdbb',
                        borderRadius: '5px',
                        padding: '3px 8px',
                        color: copied ? '#059669' : '#251f20',
                        cursor: 'pointer',
                        fontSize: '11px',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      {copied ? <Check size={11} /> : <Copy size={11} />}
                      <span>{copied ? 'Copied' : 'Copy'}</span>
                    </button>

                    <button
                      onClick={() => navigate('/app')}
                      style={{
                        background: '#670626',
                        border: 'none',
                        borderRadius: '5px',
                        padding: '4px 10px',
                        color: '#FAF6EF',
                        cursor: 'pointer',
                        fontSize: '11px',
                        fontWeight: 600,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                      }}
                    >
                      <span>Open in Studio</span>
                      <ArrowRight size={11} color="#BAD797" />
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Layer 3: Platen Bail Bar & Front Typewriter Mask */}
            <img
              src="/hero-typewriter-front.png"
              alt=""
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                zIndex: 3,
                width: '100%',
                height: '100%',
                display: 'block',
                objectFit: 'contain',
                pointerEvents: 'none',
              }}
            />
          </div>
        </div>
      ) : (
        /* Safe fallback if PNG images fail to load */
        <div
          style={{
            width: '100%',
            maxWidth: '720px',
            margin: '0 auto',
            padding: '24px',
            borderRadius: '14px',
            background: 'var(--rb-surface)',
            border: '1px solid var(--rb-border)',
          }}
        >
          <p className="font-serif" style={{ fontSize: '18px', color: 'var(--rb-text)', margin: 0 }}>
            “{fullOutputText}”
          </p>
        </div>
      )}

      {/* Color Diff Legend Below Typewriter */}
      <div
        style={{
          width: '100%',
          maxWidth: '720px',
          margin: '16px auto 0',
          padding: '10px 16px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          fontSize: '11.5px',
          color: 'var(--rb-text-muted)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: isDark ? '#e27293' : '#670626' }} />
            Vocabulary Elevation
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: '#f59e0b' }} />
            Syntactic Clause Inversion
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '8px', height: '8px', borderRadius: '2px', background: 'var(--rb-border)' }} />
            Factual Anchor
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, color: 'var(--rb-text)' }}>
          <ShieldCheck size={13} color="#059669" />
          <span>Zero Plagiarism & Fact Preservation</span>
        </div>
      </div>

      {/* BOTTOM SCROLL INDICATOR */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          marginTop: '28px',
        }}
      >
        <a
          href="#engine"
          style={{
            display: 'inline-flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '6px',
            textDecoration: 'none',
            color: 'var(--rb-text-muted)',
            fontSize: '11px',
            fontWeight: 600,
            letterSpacing: '0.08em',
            textTransform: 'uppercase',
            transition: 'color 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--rb-primary)')}
          onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--rb-text-muted)')}
        >
          <span>Explore Architecture & Features</span>
          <span style={{ fontSize: '13px' }}>↓</span>
        </a>
      </div>
    </section>
  );
};
