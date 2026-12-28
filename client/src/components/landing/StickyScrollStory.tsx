import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Sparkles } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

type SegmentType = 'plain' | 'structure' | 'lexical' | 'anchor';

interface AnnotatedSegment {
  text: string;
  type: SegmentType;
}

interface EngineStage {
  step: number;
  label: string;
  tag: string;
  tagColor: string;
  shortDesc: string;
  segments: AnnotatedSegment[];
  syntaxShift: string;
  meaningLock: string;
  humanScore: string;
}

const ORIGINAL_DRAFT =
  'The results were not very good because the sample size was too small and we did not have enough time.';

const STAGES: EngineStage[] = [
  {
    step: 1,
    label: 'Parse & Lock Meaning',
    tag: 'Meaning Anchor',
    tagColor: '#3b82f6',
    shortDesc: 'Identifies causal claims and locks key facts before any edits.',
    segments: [
      { text: 'The ', type: 'plain' },
      { text: 'results', type: 'anchor' },
      { text: ' were not very good because the ', type: 'plain' },
      { text: 'sample size', type: 'anchor' },
      { text: ' was too small and we did not have enough ', type: 'plain' },
      { text: 'time', type: 'anchor' },
      { text: '.', type: 'plain' },
    ],
    syntaxShift:
      'Maps cause-and-effect links across two trailing clauses so factual relationships cannot invert during rewriting.',
    meaningLock: '100%',
    humanScore: '64%',
  },
  {
    step: 2,
    label: 'Invert Clause Hierarchy',
    tag: 'Structural Move',
    tagColor: '#ef4444',
    shortDesc: 'Promotes subordinate causes to the front and reshapes syntax.',
    segments: [
      { text: 'Because the ', type: 'structure' },
      { text: 'sample size', type: 'anchor' },
      { text: ' was limited and ', type: 'structure' },
      { text: 'time', type: 'anchor' },
      { text: ' ran short, ', type: 'structure' },
      { text: 'the experimental ', type: 'plain' },
      { text: 'results', type: 'anchor' },
      { text: ' fell short of significance.', type: 'plain' },
    ],
    syntaxShift:
      'Relocates the causal clauses ahead of the main claim, breaking robotic subject-verb-because symmetry.',
    meaningLock: '100%',
    humanScore: '81%',
  },
  {
    step: 3,
    label: 'Calibrate Vocabulary',
    tag: 'Lexical Swap',
    tagColor: '#d97706',
    shortDesc: 'Replaces vague filler with domain-fit wording.',
    segments: [
      { text: 'Due to ', type: 'lexical' },
      { text: 'constrained ', type: 'lexical' },
      { text: 'sample sizes', type: 'anchor' },
      { text: ' and ', type: 'plain' },
      { text: 'tight project timelines', type: 'lexical' },
      { text: ', ', type: 'plain' },
      { text: 'our empirical findings', type: 'lexical' },
      { text: ' lacked statistical significance.', type: 'plain' },
    ],
    syntaxShift:
      'Upgrades informal phrasing ("not very good", "too small") without injecting thesaurus clichés.',
    meaningLock: '100%',
    humanScore: '91%',
  },
  {
    step: 4,
    label: 'Vary Cadence & Polish',
    tag: 'Natural Rhythm',
    tagColor: '#059669',
    shortDesc: 'Tunes sentence pacing for crisp, human-sounding prose.',
    segments: [
      { text: 'Small ', type: 'plain' },
      { text: 'sample sizes', type: 'anchor' },
      { text: ' and ', type: 'plain' },
      { text: 'strict deadlines', type: 'lexical' },
      { text: ' left the ', type: 'structure' },
      { text: 'findings', type: 'anchor' },
      { text: ' without enough statistical weight.', type: 'plain' },
    ],
    syntaxShift:
      'Tightens nominal clauses into direct, natural phrasing with zero predictable AI transition markers.',
    meaningLock: '100%',
    humanScore: '98%',
  },
];

interface StickyScrollStoryProps {
  isDark?: boolean;
}

export const StickyScrollStory: React.FC<StickyScrollStoryProps> = ({ isDark = false }) => {
  const navigate = useNavigate();
  const [activeStep, setActiveStep] = useState<number>(2);
  const currentStage = STAGES.find((s) => s.step === activeStep) || STAGES[0];

  const getSegmentStyle = (type: SegmentType): React.CSSProperties => {
    if (type === 'structure') {
      return {
        background: isDark ? 'rgba(239, 68, 68, 0.16)' : 'rgba(239, 68, 68, 0.1)',
        borderBottom: '2px solid rgba(239, 68, 68, 0.65)',
        borderRadius: '3px',
        padding: '1px 3px',
      };
    }
    if (type === 'lexical') {
      return {
        background: isDark ? 'rgba(245, 158, 11, 0.16)' : 'rgba(245, 158, 11, 0.14)',
        borderBottom: '2px solid rgba(245, 158, 11, 0.7)',
        borderRadius: '3px',
        padding: '1px 3px',
      };
    }
    if (type === 'anchor') {
      return {
        background: isDark ? 'rgba(59, 130, 246, 0.16)' : 'rgba(59, 130, 246, 0.1)',
        borderBottom: '2px solid rgba(59, 130, 246, 0.6)',
        borderRadius: '3px',
        padding: '1px 3px',
      };
    }
    return {};
  };

  return (
    <section
      id="engine"
      style={{
        padding: 'clamp(44px, 6vw, 68px) 16px',
        maxWidth: '1240px',
        margin: '0 auto',
      }}
    >
      {/* Top Section Header */}
      <div
        className="editorial-asymmetric-header"
        style={{
          borderBottom: '1px solid var(--rb-border)',
          paddingBottom: '24px',
          marginBottom: '32px',
        }}
      >
        <div>
          <div className="editorial-eyebrow-badge" style={{ marginBottom: '14px' }}>
            <span>HOW THE ENGINE THINKS</span>
          </div>
          <h2
            className="editorial-headline"
            style={{
              fontSize: 'clamp(30px, 4.2vw, 46px)',
              fontWeight: 700,
              color: 'var(--rb-text)',
              margin: 0,
              maxWidth: '580px',
            }}
          >
            Rewrite structure, not just isolated words.
          </h2>
        </div>

        <p
          style={{
            fontSize: '15.5px',
            lineHeight: 1.65,
            color: 'var(--rb-text-secondary)',
            margin: 0,
            maxWidth: '480px',
          }}
        >
          Shallow paraphrasers swap random synonyms and break tone. Step through how RewriteBot parses meaning, inverts clauses, and calibrates rhythm in four passes.
        </p>
      </div>

      {/* 2-Column Editorial Workbench */}
      <div className="editorial-sticky-grid">
        {/* Left: Interactive 4-Stage Stepper */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {STAGES.map((stage) => {
            const isActive = activeStep === stage.step;
            return (
              <button
                key={stage.step}
                type="button"
                aria-pressed={isActive}
                onClick={() => setActiveStep(stage.step)}
                style={{
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '14px',
                  padding: '16px 18px',
                  borderRadius: '12px',
                  border: isActive
                    ? isDark
                      ? '1.5px solid var(--rb-accent)'
                      : '1.5px solid var(--rb-primary)'
                    : '1px solid var(--rb-border)',
                  background: isActive ? 'var(--rb-surface)' : 'transparent',
                  color: 'var(--rb-text)',
                  cursor: 'pointer',
                  textAlign: 'left',
                  boxShadow: isActive ? 'var(--rb-shadow-sm)' : 'none',
                  transition: 'background-color 0.2s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.2s ease, box-shadow 0.2s ease',
                }}
              >
                <span
                  style={{
                    width: '28px',
                    height: '28px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: '12px',
                    fontWeight: 700,
                    flexShrink: 0,
                    marginTop: '1px',
                    background: isActive
                      ? isDark
                        ? 'var(--rb-accent)'
                        : 'var(--rb-primary)'
                      : 'var(--rb-surface-cream)',
                    color: isActive ? (isDark ? '#171314' : '#ffffff') : 'var(--rb-text-muted)',
                    border: isActive ? 'none' : '1px solid var(--rb-border)',
                  }}
                >
                  0{stage.step}
                </span>

                <div style={{ flex: 1 }}>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '6px 8px',
                      marginBottom: '4px',
                    }}
                  >
                    <span style={{ fontSize: '14.5px', fontWeight: isActive ? 700 : 600 }}>
                      {stage.label}
                    </span>
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '999px',
                        color: stage.tagColor,
                        background: isDark ? 'rgba(255, 255, 255, 0.05)' : 'var(--rb-surface-cream)',
                        border: '1px solid var(--rb-border)',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {stage.tag}
                    </span>
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--rb-text-secondary)', lineHeight: 1.5 }}>
                    {stage.shortDesc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right: Annotated Transformation Workbench */}
        <div
          style={{
            background: 'var(--rb-surface)',
            borderRadius: '14px',
            border: '1px solid var(--rb-border)',
            boxShadow: 'var(--rb-shadow-sm)',
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
          }}
        >
          {/* Workbench Top Bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '14px 20px',
              borderBottom: '1px solid var(--rb-border)',
              background: 'var(--rb-surface-cream)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span
                style={{
                  fontSize: '11.5px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: isDark ? 'var(--rb-accent)' : 'var(--rb-primary)',
                }}
              >
                Pass 0{currentStage.step} / 04
              </span>
              <span style={{ color: 'var(--rb-border)' }}>|</span>
              <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--rb-text)' }}>
                {currentStage.label}
              </span>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                onClick={() => setActiveStep((prev) => (prev > 1 ? prev - 1 : STAGES.length))}
                aria-label="Previous pass"
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '6px',
                  border: '1px solid var(--rb-border)',
                  background: 'var(--rb-surface)',
                  color: 'var(--rb-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ArrowLeft size={13} />
              </button>
              <button
                type="button"
                onClick={() => setActiveStep((prev) => (prev < STAGES.length ? prev + 1 : 1))}
                aria-label="Next pass"
                style={{
                  width: '28px',
                  height: '28px',
                  borderRadius: '6px',
                  border: '1px solid var(--rb-border)',
                  background: 'var(--rb-surface)',
                  color: 'var(--rb-text)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <ArrowRight size={13} />
              </button>
            </div>
          </div>

          <div key={currentStage.step} className="stage-swap-in" style={{ padding: 'clamp(18px, 3vw, 26px)' }}>
            {/* Pinned Original Draft Ribbon */}
            <div
              style={{
                padding: '10px 14px',
                borderRadius: '8px',
                background: 'var(--rb-surface-cream)',
                border: '1px solid var(--rb-border)',
                marginBottom: '20px',
              }}
            >
              <div
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: 'var(--rb-text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: '4px',
                }}
              >
                Original Input
              </div>
              <div
                style={{
                  fontSize: '13px',
                  color: 'var(--rb-text-muted)',
                  lineHeight: 1.5,
                  textDecoration: activeStep > 1 ? 'line-through' : 'none',
                }}
              >
                {ORIGINAL_DRAFT}
              </div>
            </div>

            {/* Live Annotated Rewrite Output */}
            <div style={{ marginBottom: '20px' }}>
              <div
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  color: isDark ? 'var(--rb-accent)' : 'var(--rb-primary)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  marginBottom: '8px',
                }}
              >
                Rewritten Output
              </div>
              <div
                className="font-serif"
                style={{
                  fontSize: 'clamp(18px, 2.3vw, 22px)',
                  lineHeight: 1.65,
                  color: 'var(--rb-text)',
                  minHeight: '74px',
                }}
              >
                "
                {currentStage.segments.map((seg, idx) => (
                  <span key={idx} style={getSegmentStyle(seg.type)}>
                    {seg.text}
                  </span>
                ))}
                "
              </div>
            </div>

            {/* 3-Color Diff Legend */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '14px',
                paddingBottom: '18px',
                marginBottom: '18px',
                borderBottom: '1px solid var(--rb-border-light)',
                fontSize: '11.5px',
                color: 'var(--rb-text-secondary)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#ef4444' }} />
                Structural Move
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#f59e0b' }} />
                Lexical Choice
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '3px', background: '#3b82f6' }} />
                Locked Meaning
              </span>
            </div>

            {/* Explanation + Metrics */}
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <p style={{ fontSize: '13.5px', color: 'var(--rb-text-secondary)', lineHeight: 1.6, margin: 0 }}>
                {currentStage.syntaxShift}
              </p>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '12px',
                  paddingTop: '12px',
                }}
              >
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: '6px',
                      background: 'var(--rb-surface-cream)',
                      border: '1px solid var(--rb-border)',
                      color: 'var(--rb-text)',
                    }}
                  >
                    Meaning Lock: {currentStage.meaningLock}
                  </span>
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      padding: '4px 10px',
                      borderRadius: '6px',
                      background: 'var(--rb-surface-cream)',
                      border: '1px solid var(--rb-border)',
                      color: isDark ? '#BAD797' : '#15803d',
                    }}
                  >
                    Human Cadence: {currentStage.humanScore}
                  </span>
                </div>

                <button
                  onClick={() => navigate('/app')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    border: 'none',
                    background: isDark ? 'var(--rb-accent)' : 'var(--rb-primary)',
                    color: isDark ? '#171314' : '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  <Sparkles size={13} />
                  <span>Try in Studio</span>
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
