import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { useAuthStore } from '../stores/authStore';
import { useThemeStore } from '../stores/themeStore';
import { getMicroToolBySlug, MICRO_TOOLS } from '../components/tools/microToolsCatalog';
import {
  ImageToPdfTool,
  PdfConverterTool,
  PdfMergeSplitTool,
} from '../components/tools/PdfMicroTools';
import {
  AiDetectorTool,
  CitationGeneratorTool,
  DocumentConverterTool,
  EssayCheckerTool,
  PassiveVoiceTool,
  ReadabilityCheckerTool,
  TextCleanerTool,
  TextCompareTool,
  WordCounterTool,
} from '../components/tools/WritingMicroTools';

const CATEGORIES = ['Writing & AI', 'PDF & Docs', 'Academic & Diff'] as const;

export function MicroTools() {
  const { toolSlug } = useParams<{ toolSlug?: string }>();
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isDark = useThemeStore((s) => s.isDark);

  const activeTool = getMicroToolBySlug(toolSlug);

  useEffect(() => {
    document.title = activeTool.seoTitle;
    const descMeta = document.querySelector('meta[name="description"]');
    if (descMeta) {
      descMeta.setAttribute('content', activeTool.seoDescription);
    }
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute(
        'href',
        `https://rewritebot-client.vercel.app/tools/${activeTool.slug}`
      );
    }
  }, [activeTool]);

  const handleSendToStudio = (text: string) => {
    try {
      sessionStorage.setItem('rb_prefill_text', text);
    } catch {
      // ignore storage errors
    }
    navigate(isAuthenticated ? '/app' : '/register?redirect=/app');
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--rb-background)',
        color: 'var(--rb-text)',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Top Bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 50,
          background: isDark ? 'rgba(23, 19, 20, 0.92)' : 'rgba(247, 243, 235, 0.92)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          borderBottom: '1px solid var(--rb-border)',
          padding: '10px 18px',
        }}
      >
        <div
          style={{
            maxWidth: '1320px',
            margin: '0 auto',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
            <BrandLogo variant="compact" height={32} to="/" />
            <Link
              to="/"
              className="hide-on-mobile"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                padding: '6px 10px',
                borderRadius: '8px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface)',
                color: 'var(--rb-text)',
                fontSize: '12.5px',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <ArrowLeft size={13} />
              <span>Home</span>
            </Link>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <NotificationBell />
            <ThemeToggle showLabel={false} />
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? '/app' : '/register?redirect=/app')}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                padding: '7px 14px',
                borderRadius: '8px',
                border: 'none',
                background: '#670626',
                color: '#FAF6EF',
                fontSize: '12.5px',
                fontWeight: 700,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <span>{isAuthenticated ? 'Open Studio' : 'Try AI Studio Free'}</span>
              <ArrowRight size={13} color="#BAD797" />
            </button>
          </div>
        </div>
      </header>

      {/* Body with Left Sidebar on Desktop + Scrollable Tool Strip on Mobile */}
      <div
        style={{
          flex: 1,
          width: '100%',
          maxWidth: '1320px',
          margin: '0 auto',
          display: 'flex',
          gap: '24px',
          padding: '20px 16px 40px',
          boxSizing: 'border-box',
        }}
      >
        {/* Desktop Left Sidebar */}
        <aside
          aria-label="Free Writing & PDF Micro-Tools"
          className="studio-left-sidebar"
          style={{
            width: '244px',
            flexShrink: 0,
            alignSelf: 'flex-start',
            position: 'sticky',
            top: '76px',
            background: 'var(--rb-surface)',
            border: '1px solid var(--rb-border)',
            borderRadius: '16px',
            padding: '14px 12px',
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {CATEGORIES.map((category) => (
            <div key={category} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div
                style={{
                  fontSize: '10.5px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.09em',
                  color: 'var(--rb-text-muted)',
                  padding: '2px 8px 4px',
                }}
              >
                {category}
              </div>
              {MICRO_TOOLS.filter((t) => t.category === category).map((tool) => {
                const active = tool.slug === activeTool.slug;
                const Icon = tool.Icon;
                return (
                  <button
                    key={tool.slug}
                    type="button"
                    onClick={() => navigate(`/tools/${tool.slug}`)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '9px',
                      width: '100%',
                      padding: '8px 10px',
                      borderRadius: '9px',
                      border: active ? '1px solid var(--rb-primary-border)' : '1px solid transparent',
                      background: active ? 'var(--rb-primary-light)' : 'transparent',
                      color: active ? 'var(--rb-primary)' : 'var(--rb-text-secondary)',
                      fontSize: '13px',
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <Icon size={15} color={active ? tool.accentColor : undefined} />
                    <span>{tool.shortTitle}</span>
                  </button>
                );
              })}
            </div>
          ))}

          <div
            style={{
              padding: '12px',
              borderRadius: '12px',
              background: 'var(--rb-surface-cream)',
              border: '1px solid var(--rb-border)',
              fontSize: '11.5px',
              lineHeight: 1.5,
              color: 'var(--rb-text-secondary)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 700, color: '#16a34a', marginBottom: '4px' }}>
              <ShieldCheck size={14} /> 100% Client-Side
            </div>
            PDFs and text utilities execute directly inside your browser for instant speed and privacy.
          </div>
        </aside>

        {/* Main Workspace Card */}
        <main style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Mobile Tool Switcher Pills */}
          <div
            className="show-on-mobile hide-on-desktop no-scrollbar"
            style={{
              display: 'none',
              gap: '6px',
              overflowX: 'auto',
              paddingBottom: '4px',
            }}
          >
            {MICRO_TOOLS.map((tool) => {
              const active = tool.slug === activeTool.slug;
              return (
                <button
                  key={tool.slug}
                  type="button"
                  onClick={() => navigate(`/tools/${tool.slug}`)}
                  style={{
                    padding: '6px 12px',
                    borderRadius: '999px',
                    border: active ? '1px solid #670626' : '1px solid var(--rb-border)',
                    background: active ? '#670626' : 'var(--rb-surface)',
                    color: active ? '#FAF6EF' : 'var(--rb-text)',
                    fontSize: '12px',
                    fontWeight: 600,
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                    cursor: 'pointer',
                  }}
                >
                  {tool.shortTitle}
                </button>
              );
            })}
          </div>

          <section
            style={{
              background: 'var(--rb-surface)',
              border: '1px solid var(--rb-border)',
              borderRadius: '18px',
              padding: 'clamp(18px, 3vw, 28px)',
              boxShadow: 'var(--rb-shadow-sm)',
              display: 'flex',
              flexDirection: 'column',
              gap: '18px',
            }}
          >
            <div>
              <div
                style={{
                  display: 'inline-block',
                  padding: '3px 10px',
                  borderRadius: '999px',
                  background: 'var(--rb-surface-cream)',
                  border: '1px solid var(--rb-border)',
                  fontSize: '11px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: 'var(--rb-text-secondary)',
                  marginBottom: '8px',
                }}
              >
                {activeTool.category} · Free Tool
              </div>
              <h1 style={{ margin: '0 0 6px', fontSize: 'clamp(22px, 3vw, 28px)', fontWeight: 800, letterSpacing: '-0.02em' }}>
                {activeTool.title}
              </h1>
              <p style={{ margin: 0, fontSize: '14px', color: 'var(--rb-text-secondary)', lineHeight: 1.55 }}>
                {activeTool.tagline}
              </p>
            </div>

            {activeTool.slug === 'word-counter' && (
              <WordCounterTool onSendToStudio={handleSendToStudio} />
            )}
            {activeTool.slug === 'readability-checker' && (
              <ReadabilityCheckerTool onSendToStudio={handleSendToStudio} isDark={isDark} />
            )}
            {activeTool.slug === 'ai-detector' && (
              <AiDetectorTool onSendToStudio={handleSendToStudio} isDark={isDark} />
            )}
            {activeTool.slug === 'passive-voice' && (
              <PassiveVoiceTool onSendToStudio={handleSendToStudio} isDark={isDark} />
            )}
            {activeTool.slug === 'text-cleaner' && (
              <TextCleanerTool onSendToStudio={handleSendToStudio} />
            )}
            {activeTool.slug === 'pdf-merge-split' && <PdfMergeSplitTool />}
            {activeTool.slug === 'pdf-converter' && (
              <PdfConverterTool onSendToStudio={handleSendToStudio} />
            )}
            {activeTool.slug === 'image-to-pdf' && <ImageToPdfTool />}
            {activeTool.slug === 'document-converter' && (
              <DocumentConverterTool onSendToStudio={handleSendToStudio} />
            )}
            {activeTool.slug === 'citation-generator' && <CitationGeneratorTool />}
            {activeTool.slug === 'essay-checker' && (
              <EssayCheckerTool onSendToStudio={handleSendToStudio} />
            )}
            {activeTool.slug === 'text-compare' && (
              <TextCompareTool onSendToStudio={handleSendToStudio} />
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
