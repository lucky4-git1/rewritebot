import React, { useMemo, useState } from 'react';
import { analyzeTextHeatmap } from '@rewritebot/shared';
import { AlertCircle, ArrowRight, Check, CheckCircle2, Copy, Download, Search, Trash2 } from 'lucide-react';
import {
  analyzeAIDetectorMetrics,
  analyzeDetailedText,
  analyzeEssayStructure,
  analyzePassiveAndFillers,
  applyTextTransform,
  formatCitations,
  type CitationMetadata,
  type TextTransformAction,
} from '../../utils/textMetrics';
import { exportDocument, type ExportFormat } from '../../utils/export';
import { computeWordDiff } from '../../utils/wordDiff';

function StudioFunnelBar({
  text,
  onSendToStudio,
  label = 'Open in RewriteBot Studio (25 Free Llama 3.3 70B Rewrites/Day)',
}: {
  text: string;
  onSendToStudio: (t: string) => void;
  label?: string;
}) {
  if (!text.trim()) return null;
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
        padding: '12px 16px',
        borderRadius: '12px',
        border: '1px solid var(--rb-primary-border)',
        background: 'var(--rb-primary-light)',
      }}
    >
      <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--rb-text)' }}>
        Ready to paraphrase, humanize, or audit originality on this text?
      </div>
      <button
        type="button"
        onClick={() => onSendToStudio(text)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '8px 16px',
          borderRadius: '9px',
          border: 'none',
          background: '#670626',
          color: '#FAF6EF',
          fontSize: '12.5px',
          fontWeight: 700,
          cursor: 'pointer',
        }}
      >
        <span>{label}</span>
        <ArrowRight size={14} />
      </button>
    </div>
  );
}

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: string;
}) {
  return (
    <div
      style={{
        padding: '12px 14px',
        borderRadius: '12px',
        border: '1px solid var(--rb-border)',
        background: 'var(--rb-surface-cream)',
      }}
    >
      <div
        style={{
          fontSize: '11px',
          fontWeight: 700,
          textTransform: 'uppercase',
          color: 'var(--rb-text-muted)',
        }}
      >
        {label}
      </div>
      <div
        style={{
          fontSize: '20px',
          fontWeight: 800,
          color: accent || 'var(--rb-text)',
          marginTop: '2px',
        }}
      >
        {value}
      </div>
    </div>
  );
}

export const WordCounterTool: React.FC<{ onSendToStudio: (t: string) => void }> = ({
  onSendToStudio,
}) => {
  const [text, setText] = useState(
    'RewriteBot transforms complex academic and business drafts with genuine syntactic restructuring. Good writing blends short punchy thoughts with clear explanatory clauses so every reader stays engaged.'
  );
  const stats = useMemo(() => analyzeDetailedText(text), [text]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))',
          gap: '10px',
        }}
      >
        {[
          { label: 'Words', value: stats.words },
          { label: 'Characters', value: stats.characters },
          { label: 'No Spaces', value: stats.charactersNoSpaces },
          { label: 'Sentences', value: stats.sentences },
          { label: 'Paragraphs', value: stats.paragraphs },
          { label: 'Reading Time', value: `${stats.readingTimeMinutes} min` },
        ].map((card) => (
          <div
            key={card.label}
            style={{
              padding: '12px 14px',
              borderRadius: '12px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface-cream)',
            }}
          >
            <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--rb-text-muted)' }}>
              {card.label}
            </div>
            <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--rb-text)', marginTop: '2px' }}>
              {card.value}
            </div>
          </div>
        ))}
      </div>

      <textarea
        rows={10}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste or type your text here for live word, character, sentence, and keyword counts…"
        style={{
          width: '100%',
          padding: '14px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface)',
          color: 'var(--rb-text)',
          fontSize: '14.5px',
          lineHeight: 1.65,
          resize: 'vertical',
          fontFamily: 'inherit',
        }}
      />

      {stats.topKeywords.length > 0 && (
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 14px',
            borderRadius: '10px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface-cream)',
            fontSize: '12px',
          }}
        >
          <span style={{ fontWeight: 700, color: 'var(--rb-text)' }}>Top Keywords:</span>
          {stats.topKeywords.map((kw) => (
            <span
              key={kw.word}
              style={{
                padding: '3px 9px',
                borderRadius: '999px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface)',
                color: 'var(--rb-text-secondary)',
                fontWeight: 600,
              }}
            >
              {kw.word} ({kw.count})
            </span>
          ))}
          <span style={{ marginLeft: 'auto', color: 'var(--rb-text-muted)' }}>
            Avg sentence: {stats.avgWordsPerSentence} words • Speaking: {stats.speakingTimeMinutes} min
          </span>
        </div>
      )}

      <StudioFunnelBar text={text} onSendToStudio={onSendToStudio} />
    </div>
  );
};

export const ReadabilityCheckerTool: React.FC<{
  onSendToStudio: (t: string) => void;
  isDark?: boolean;
}> = ({ onSendToStudio, isDark = false }) => {
  const [text, setText] = useState(
    'Furthermore, organizations must delve into this multifaceted landscape to leverage emerging opportunities, thereby ensuring seamless growth. By contrast, simpler prose feels direct. Readers trust specific examples far more than vague corporate buzzwords.'
  );
  const stats = useMemo(() => analyzeDetailedText(text), [text]);
  const heatmap = useMemo(() => analyzeTextHeatmap(text), [text]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: '10px',
        }}
      >
        <div style={{ padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--rb-border)', background: 'var(--rb-surface-cream)' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--rb-text-muted)' }}>
            Natural Cadence
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: heatmap.overallHumanConfidence >= 80 ? '#16a34a' : heatmap.overallHumanConfidence >= 60 ? '#d97706' : '#dc2626' }}>
            {heatmap.overallHumanConfidence}%
          </div>
        </div>
        <div style={{ padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--rb-border)', background: 'var(--rb-surface-cream)' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--rb-text-muted)' }}>
            Flesch Reading Ease
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--rb-text)' }}>
            {stats.fleschReadingEase}/100
          </div>
        </div>
        <div style={{ padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--rb-border)', background: 'var(--rb-surface-cream)' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--rb-text-muted)' }}>
            Grade Level
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--rb-text)' }}>
            Grade {stats.fleschKincaidGrade}
          </div>
        </div>
        <div style={{ padding: '12px 14px', borderRadius: '12px', border: '1px solid var(--rb-border)', background: 'var(--rb-surface-cream)' }}>
          <div style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', color: 'var(--rb-text-muted)' }}>
            Passive Voice Sentences
          </div>
          <div style={{ fontSize: '22px', fontWeight: 800, color: 'var(--rb-text)' }}>
            {stats.passiveSentenceCount}
          </div>
        </div>
      </div>

      <textarea
        rows={7}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste text to inspect readability grade, passive voice, and AI clichés…"
        style={{
          width: '100%',
          padding: '14px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface)',
          color: 'var(--rb-text)',
          fontSize: '14px',
          lineHeight: 1.6,
          resize: 'vertical',
          fontFamily: 'inherit',
        }}
      />

      {heatmap.sentences.length > 0 && (
        <div
          style={{
            padding: '16px',
            borderRadius: '12px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface-cream)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px', fontSize: '12px' }}>
            <span style={{ fontWeight: 700, color: 'var(--rb-text)' }}>
              Sentence AI-Tell Heatmap ({stats.readabilityLabel})
            </span>
            <span style={{ color: 'var(--rb-text-muted)' }}>
              {heatmap.highRiskCount} high-risk • {heatmap.mediumRiskCount} medium • {heatmap.lowRiskCount} clean
            </span>
          </div>
          <div style={{ lineHeight: 2.0, fontSize: '14.5px' }}>
            {heatmap.sentences.map((s) => (
              <span
                key={s.index}
                title={s.reasons.length > 0 ? s.reasons.join(' | ') : 'Clean sentence'}
                style={{
                  padding: '2px 5px',
                  marginRight: '4px',
                  borderRadius: '5px',
                  background:
                    s.risk === 'high'
                      ? isDark
                        ? 'rgba(239,68,68,0.22)'
                        : 'rgba(239,68,68,0.15)'
                      : s.risk === 'medium'
                      ? isDark
                        ? 'rgba(245,158,11,0.2)'
                        : 'rgba(245,158,11,0.15)'
                      : isDark
                      ? 'rgba(34,197,94,0.14)'
                      : 'rgba(34,197,94,0.1)',
                  borderBottom: `2px solid ${
                    s.risk === 'high' ? '#ef4444' : s.risk === 'medium' ? '#d97706' : '#16a34a'
                  }`,
                }}
              >
                {s.text}
              </span>
            ))}
          </div>
        </div>
      )}

      <StudioFunnelBar
        text={text}
        onSendToStudio={onSendToStudio}
        label="Fix Flagged Sentences Free in Studio"
      />
    </div>
  );
};

export const TextCleanerTool: React.FC<{ onSendToStudio: (t: string) => void }> = ({
  onSendToStudio,
}) => {
  const [text, setText] = useState(
    'the  quick\u200B brown   fox\njumps over  the lazy dog\njumps over  the lazy dog'
  );
  const [copied, setCopied] = useState(false);

  const actions: Array<{ id: TextTransformAction; label: string }> = [
    { id: 'sentence', label: 'Sentence case' },
    { id: 'title', label: 'Title Case (AP)' },
    { id: 'upper', label: 'UPPERCASE' },
    { id: 'lower', label: 'lowercase' },
    { id: 'camel', label: 'camelCase' },
    { id: 'snake', label: 'snake_case' },
    { id: 'cleanSpaces', label: 'Fix Extra Spaces' },
    { id: 'stripInvisible', label: 'Strip Invisible Chars' },
    { id: 'dedupeLines', label: 'Remove Duplicate Lines' },
  ];

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {actions.map((a) => (
          <button
            key={a.id}
            type="button"
            onClick={() => setText((prev) => applyTextTransform(prev, a.id))}
            style={{
              padding: '7px 12px',
              borderRadius: '8px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface-cream)',
              color: 'var(--rb-text)',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            {a.label}
          </button>
        ))}
      </div>

      <textarea
        rows={9}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste messy text here…"
        style={{
          width: '100%',
          padding: '14px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface)',
          color: 'var(--rb-text)',
          fontSize: '14px',
          lineHeight: 1.6,
          resize: 'vertical',
          fontFamily: 'inherit',
        }}
      />

      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={handleCopy}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 14px',
            borderRadius: '8px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface-cream)',
            color: 'var(--rb-text)',
            fontSize: '12.5px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {copied ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
          <span>{copied ? 'Copied Clean Text' : 'Copy Result'}</span>
        </button>
        <button
          type="button"
          onClick={() => setText('')}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 14px',
            borderRadius: '8px',
            border: '1px solid var(--rb-border)',
            background: 'transparent',
            color: 'var(--rb-text-muted)',
            fontSize: '12.5px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <Trash2 size={14} /> Clear
        </button>
      </div>

      <StudioFunnelBar text={text} onSendToStudio={onSendToStudio} />
    </div>
  );
};

export const DocumentConverterTool: React.FC<{ onSendToStudio: (t: string) => void }> = ({
  onSendToStudio,
}) => {
  const [filename, setFilename] = useState('rewritebot-document');
  const [text, setText] = useState(
    '# Executive Summary\n\nPaste plain text or Markdown notes here to convert straight into a formatted PDF or Microsoft Word (.docx) document.'
  );
  const [busy, setBusy] = useState(false);

  const runExport = async (fmt: ExportFormat) => {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await exportDocument(text, filename.trim() || 'rewritebot-document', fmt);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxWidth: '340px' }}>
        <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--rb-text-secondary)' }}>
          Output Filename
        </span>
        <input
          type="text"
          value={filename}
          onChange={(e) => setFilename(e.target.value)}
          style={{
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface)',
            color: 'var(--rb-text)',
            fontSize: '13.5px',
          }}
        />
      </label>

      <textarea
        rows={10}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste text or Markdown content…"
        style={{
          width: '100%',
          padding: '14px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface)',
          color: 'var(--rb-text)',
          fontSize: '14px',
          lineHeight: 1.6,
          resize: 'vertical',
          fontFamily: 'inherit',
        }}
      />

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
        {[
          { fmt: 'pdf' as ExportFormat, label: 'Download PDF (.pdf)', primary: true },
          { fmt: 'docx' as ExportFormat, label: 'Download Word (.docx)', primary: false },
          { fmt: 'md' as ExportFormat, label: 'Download Markdown (.md)', primary: false },
          { fmt: 'txt' as ExportFormat, label: 'Download Text (.txt)', primary: false },
        ].map((btn) => (
          <button
            key={btn.fmt}
            type="button"
            disabled={busy || !text.trim()}
            onClick={() => runExport(btn.fmt)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '9px 15px',
              borderRadius: '9px',
              border: btn.primary ? 'none' : '1px solid var(--rb-border)',
              background: btn.primary ? '#059669' : 'var(--rb-surface-cream)',
              color: btn.primary ? '#fff' : 'var(--rb-text)',
              fontSize: '13px',
              fontWeight: 700,
              cursor: busy || !text.trim() ? 'not-allowed' : 'pointer',
            }}
          >
            <Download size={14} />
            <span>{btn.label}</span>
          </button>
        ))}
      </div>

      <StudioFunnelBar text={text} onSendToStudio={onSendToStudio} />
    </div>
  );
};

export const CitationGeneratorTool: React.FC = () => {
  const [doiQuery, setDoiQuery] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [lookupMsg, setLookupMsg] = useState('');
  const [copiedStyle, setCopiedStyle] = useState('');
  const [meta, setMeta] = useState<CitationMetadata>({
    type: 'article',
    authors: 'Ashish Vaswani, Noam Shazeer',
    title: 'Attention Is All You Need',
    year: '2017',
    container: 'Advances in Neural Information Processing Systems',
    volume: '30',
    pages: '5998-6008',
    doi: '10.48550/arXiv.1706.03762',
    url: '',
  });

  const outputs = useMemo(() => formatCitations(meta), [meta]);

  const handleDoiLookup = async () => {
    const clean = doiQuery.trim().replace(/^https?:\/\/doi\.org\//i, '');
    if (!clean) return;
    setLookingUp(true);
    setLookupMsg('');
    try {
      const resp = await fetch(`https://api.crossref.org/works/${encodeURIComponent(clean)}`);
      if (!resp.ok) throw new Error('DOI not found in Crossref');
      const data = await resp.json();
      const msg = data?.message;
      const authors = Array.isArray(msg?.author)
        ? msg.author
            .map((a: any) => [a.given, a.family].filter(Boolean).join(' '))
            .filter(Boolean)
            .join(', ')
        : '';
      const year =
        msg?.published?.['date-parts']?.[0]?.[0] ||
        msg?.created?.['date-parts']?.[0]?.[0] ||
        '';
      setMeta({
        type: 'article',
        authors: authors || meta.authors,
        title: msg?.title?.[0] || meta.title,
        year: String(year || meta.year),
        container: msg?.['container-title']?.[0] || meta.container,
        volume: msg?.volume || '',
        issue: msg?.issue || '',
        pages: msg?.page || '',
        doi: clean,
        url: msg?.URL || '',
      });
      setLookupMsg('Auto-filled metadata from Crossref!');
    } catch (e: any) {
      setLookupMsg(e?.message || 'Could not resolve DOI.');
    } finally {
      setLookingUp(false);
    }
  };

  const copyCitation = async (styleKey: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedStyle(styleKey);
      setTimeout(() => setCopiedStyle(''), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* DOI Autofill Bar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '8px',
          alignItems: 'center',
          padding: '12px 14px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface-cream)',
        }}
      >
        <input
          type="text"
          value={doiQuery}
          onChange={(e) => setDoiQuery(e.target.value)}
          placeholder="Paste DOI (e.g. 10.1038/s41586-021-03819-2) to auto-fill…"
          style={{
            flex: '1 1 240px',
            padding: '8px 12px',
            borderRadius: '8px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface)',
            color: 'var(--rb-text)',
            fontSize: '13px',
          }}
        />
        <button
          type="button"
          onClick={handleDoiLookup}
          disabled={lookingUp || !doiQuery.trim()}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: '8px 14px',
            borderRadius: '8px',
            border: 'none',
            background: '#0f766e',
            color: '#fff',
            fontSize: '12.5px',
            fontWeight: 700,
            cursor: lookingUp ? 'wait' : 'pointer',
          }}
        >
          <Search size={13} />
          <span>{lookingUp ? 'Looking up…' : 'Lookup DOI'}</span>
        </button>
        {lookupMsg && (
          <span style={{ fontSize: '12px', color: 'var(--rb-text-secondary)', width: '100%' }}>
            {lookupMsg}
          </span>
        )}
      </div>

      {/* Metadata Form */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
          gap: '10px',
        }}
      >
        {[
          { key: 'authors', label: 'Authors (comma separated)' },
          { key: 'title', label: 'Title' },
          { key: 'year', label: 'Year' },
          { key: 'container', label: 'Journal / Site / Publisher' },
          { key: 'volume', label: 'Volume' },
          { key: 'pages', label: 'Pages' },
          { key: 'doi', label: 'DOI' },
          { key: 'url', label: 'URL' },
        ].map((field) => (
          <label key={field.key} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <span style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--rb-text-secondary)' }}>
              {field.label}
            </span>
            <input
              type="text"
              value={(meta as any)[field.key] || ''}
              onChange={(e) => setMeta((prev) => ({ ...prev, [field.key]: e.target.value }))}
              style={{
                padding: '8px 10px',
                borderRadius: '8px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface)',
                color: 'var(--rb-text)',
                fontSize: '13px',
              }}
            />
          </label>
        ))}
      </div>

      {/* Formatted Outputs */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {(['apa', 'mla', 'chicago', 'harvard', 'ieee', 'bibtex'] as const).map((st) => (
          <div
            key={st}
            style={{
              padding: '12px 14px',
              borderRadius: '10px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface-cream)',
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'space-between',
              gap: '12px',
            }}
          >
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: '10.5px', fontWeight: 700, textTransform: 'uppercase', color: '#670626', marginBottom: '4px' }}>
                {st.toUpperCase()}
              </div>
              <pre
                style={{
                  margin: 0,
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-word',
                  fontFamily: st === 'bibtex' ? 'monospace' : 'inherit',
                  fontSize: '13px',
                  lineHeight: 1.5,
                  color: 'var(--rb-text)',
                }}
              >
                {outputs[st]}
              </pre>
            </div>
            <button
              type="button"
              onClick={() => copyCitation(st, outputs[st])}
              style={{
                padding: '5px 10px',
                borderRadius: '6px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface)',
                color: 'var(--rb-text)',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              {copiedStyle === st ? 'Copied!' : 'Copy'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const TextCompareTool: React.FC<{ onSendToStudio: (t: string) => void }> = ({
  onSendToStudio,
}) => {
  const [original, setOriginal] = useState(
    'Artificial intelligence helps students write reports quickly during tight university deadlines.'
  );
  const [revised, setRevised] = useState(
    'AI tools help college students draft clear essays faster when approaching strict deadlines.'
  );

  const tokens = useMemo(() => computeWordDiff(original, revised), [original, revised]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
          gap: '12px',
        }}
      >
        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--rb-text-secondary)' }}>
            Original Version
          </span>
          <textarea
            rows={6}
            value={original}
            onChange={(e) => setOriginal(e.target.value)}
            style={{
              padding: '12px',
              borderRadius: '10px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface)',
              color: 'var(--rb-text)',
              fontSize: '13.5px',
              lineHeight: 1.55,
              fontFamily: 'inherit',
            }}
          />
        </label>
        <label style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--rb-text-secondary)' }}>
            Revised Version
          </span>
          <textarea
            rows={6}
            value={revised}
            onChange={(e) => setRevised(e.target.value)}
            style={{
              padding: '12px',
              borderRadius: '10px',
              border: '1px solid var(--rb-border)',
              background: 'var(--rb-surface)',
              color: 'var(--rb-text)',
              fontSize: '13.5px',
              lineHeight: 1.55,
              fontFamily: 'inherit',
            }}
          />
        </label>
      </div>

      <div
        style={{
          padding: '16px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface-cream)',
          lineHeight: 1.85,
          fontSize: '15px',
        }}
      >
        <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--rb-text-muted)', marginBottom: '8px', textTransform: 'uppercase' }}>
          Word-Level Comparison
        </div>
        {tokens.map((t, idx) => (
          <span
            key={idx}
            style={{
              color:
                t.type === 'changed'
                  ? 'var(--rb-diff-changed-text)'
                  : t.type === 'structural'
                  ? 'var(--rb-diff-structural-text)'
                  : t.type === 'longest-unchanged'
                  ? 'var(--rb-diff-unchanged-text)'
                  : 'var(--rb-text)',
              background:
                t.type === 'changed'
                  ? 'var(--rb-diff-changed-bg)'
                  : t.type === 'structural'
                  ? 'var(--rb-diff-structural-bg)'
                  : 'transparent',
              fontWeight: t.type === 'changed' || t.type === 'structural' ? 600 : 400,
              borderRadius: '4px',
              padding: t.type === 'changed' || t.type === 'structural' ? '1px 3px' : '0px',
            }}
          >
            {t.text}
          </span>
        ))}
      </div>

      <StudioFunnelBar text={revised || original} onSendToStudio={onSendToStudio} />
    </div>
  );
};

export const AiDetectorTool: React.FC<{ onSendToStudio: (t: string) => void; isDark: boolean }> = ({
  onSendToStudio,
  isDark,
}) => {
  const [text, setText] = useState(
    'Furthermore, it is imperative to note that artificial intelligence plays a pivotal role in transforming modern workflows. By leveraging innovative methodologies, organizations can streamline complex operations effectively, thereby enhancing overall productivity. Wait—does real writing sound like that? Usually not. People write unevenly.'
  );
  const analysis = useMemo(() => analyzeAIDetectorMetrics(text), [text]);
  const h = analysis.heatmap;

  const badgeStyle = (risk: 'low' | 'medium' | 'high') => {
    if (risk === 'high') {
      return {
        bg: isDark ? 'rgba(220,38,38,0.22)' : 'rgba(220,38,38,0.12)',
        border: isDark ? 'rgba(248,113,113,0.45)' : 'rgba(220,38,38,0.3)',
        color: isDark ? '#fca5a5' : '#991b1b',
      };
    }
    if (risk === 'medium') {
      return {
        bg: isDark ? 'rgba(217,119,6,0.22)' : 'rgba(217,119,6,0.12)',
        border: isDark ? 'rgba(251,191,36,0.45)' : 'rgba(217,119,6,0.3)',
        color: isDark ? '#fcd34d' : '#92400e',
      };
    }
    return {
      bg: isDark ? 'rgba(22,163,74,0.18)' : 'rgba(22,163,74,0.10)',
      border: isDark ? 'rgba(74,222,128,0.38)' : 'rgba(22,163,74,0.26)',
      color: isDark ? '#86efac' : '#166534',
    };
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <textarea
        rows={7}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste text to inspect GPTZero/ZeroGPT risk signals, sentence burstiness, and lexical variety…"
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: '14px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface)',
          color: 'var(--rb-text)',
          fontSize: '14px',
          lineHeight: 1.6,
          fontFamily: 'inherit',
        }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
        <StatTile label="AI Signal Score" value={`${analysis.aiLikelihoodScore}%`} accent="#670626" />
        <StatTile label="Classification" value={analysis.verdict} accent="#2563eb" />
        <StatTile label="Burstiness SD" value={`${h.burstinessStdDev} w`} accent="#059669" />
        <StatTile label="Lexical Diversity" value={`${analysis.lexicalDiversityPercent}%`} accent="#d97706" />
        <StatTile label="Bigram Repeat" value={`${analysis.bigramRepetitionPercent}%`} accent="#7c3aed" />
        <StatTile label="Human Sentences" value={`${h.lowRiskCount}/${h.totalSentences}`} accent="#0f766e" />
      </div>

      {h.sentences.length > 0 && (
        <div
          style={{
            padding: '14px 16px',
            borderRadius: '12px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface-cream)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}
        >
          <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--rb-text-secondary)', textTransform: 'uppercase' }}>
            Sentence-Level Cadence & AI-Tell Signals
          </div>
          {h.sentences.map((s, idx) => {
            const c = badgeStyle(s.risk);
            return (
              <div
                key={idx}
                style={{
                  padding: '9px 12px',
                  borderRadius: '8px',
                  background: c.bg,
                  border: `1px solid ${c.border}`,
                  color: 'var(--rb-text)',
                  fontSize: '13.5px',
                  lineHeight: 1.5,
                }}
              >
                <div>{s.text}</div>
                <div style={{ marginTop: '4px', fontSize: '11.5px', fontWeight: 600, color: c.color }}>
                  {s.wordCount} words · {s.risk.toUpperCase()} AI signal ·{' '}
                  {s.reasons.length > 0 ? s.reasons.join(', ') : 'Natural cadence'}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <StudioFunnelBar
        text={text}
        onSendToStudio={onSendToStudio}
        label="Humanize Flagged Sentences in Studio"
      />
    </div>
  );
};

export const PassiveVoiceTool: React.FC<{ onSendToStudio: (t: string) => void; isDark: boolean }> = ({
  onSendToStudio,
  isDark,
}) => {
  const [text, setText] = useState(
    'The quarterly financial report was carefully reviewed by the committee. In order to improve results, we basically need to focus on really clear milestones that were defined last month.'
  );
  const res = useMemo(() => analyzePassiveAndFillers(text), [text]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <textarea
        rows={6}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste your draft to catch passive-voice clauses and weak filler words…"
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: '14px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface)',
          color: 'var(--rb-text)',
          fontSize: '14px',
          lineHeight: 1.6,
          fontFamily: 'inherit',
        }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '10px' }}>
        <StatTile label="Passive Sentences" value={`${res.passiveCount}/${res.totalSentences}`} accent="#b45309" />
        <StatTile label="Passive Rate" value={`${res.passivePercent}%`} accent="#670626" />
        <StatTile label="Filler / Weak Hits" value={res.weakWordCount} accent="#dc2626" />
      </div>

      {res.topWeakWords.length > 0 && (
        <div
          style={{
            padding: '12px 14px',
            borderRadius: '12px',
            border: '1px solid var(--rb-border)',
            background: 'var(--rb-surface-cream)',
            display: 'flex',
            flexWrap: 'wrap',
            gap: '8px',
            alignItems: 'center',
          }}
        >
          <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--rb-text-secondary)' }}>
            Trim or Replace:
          </span>
          {res.topWeakWords.map((item) => (
            <span
              key={item.word}
              style={{
                padding: '4px 10px',
                borderRadius: '999px',
                border: '1px solid var(--rb-border)',
                background: 'var(--rb-surface)',
                fontSize: '12px',
                fontWeight: 600,
              }}
            >
              “{item.word}” ×{item.count}
            </span>
          ))}
        </div>
      )}

      {res.sentences.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {res.sentences.map((s, idx) => {
            const hasIssue = s.isPassive || s.weakMatches.length > 0;
            return (
              <div
                key={idx}
                style={{
                  padding: '10px 12px',
                  borderRadius: '10px',
                  border: `1px solid ${
                    hasIssue
                      ? isDark
                        ? 'rgba(245,158,11,0.45)'
                        : 'rgba(217,119,6,0.35)'
                      : 'var(--rb-border)'
                  }`,
                  background: hasIssue
                    ? isDark
                      ? 'rgba(217,119,6,0.14)'
                      : 'rgba(254,243,199,0.55)'
                    : 'var(--rb-surface-cream)',
                  fontSize: '13.5px',
                  lineHeight: 1.5,
                }}
              >
                <div>{s.text}</div>
                {hasIssue && (
                  <div style={{ marginTop: '4px', fontSize: '11.5px', fontWeight: 600, color: isDark ? '#fcd34d' : '#92400e' }}>
                    {s.passiveMatches.length > 0 && `Passive: "${s.passiveMatches.join('", "')}"`}
                    {s.passiveMatches.length > 0 && s.weakMatches.length > 0 && ' · '}
                    {s.weakMatches.length > 0 && `Fillers: "${s.weakMatches.join('", "')}"`}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <StudioFunnelBar
        text={text}
        onSendToStudio={onSendToStudio}
        label="Rewrite into Crisp Active Voice in Studio"
      />
    </div>
  );
};

export const EssayCheckerTool: React.FC<{ onSendToStudio: (t: string) => void }> = ({
  onSendToStudio,
}) => {
  const [text, setText] = useState(
    'Urban green spaces consistently lower ambient neighborhood heat while supporting local biodiversity (Patel, 2024). Consequently, municipal planners are increasingly integrating canopy corridors into transit redesigns.\n\nHowever, maintenance funding often lags behind initial tree-planting grants. Without multi-year irrigation budgets, survival rates drop sharply during dry summers [1].'
  );
  const score = useMemo(() => analyzeEssayStructure(text), [text]);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <textarea
        rows={8}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Paste an essay, research abstract, or thesis section to audit structure, transitions, and citations…"
        style={{
          width: '100%',
          boxSizing: 'border-box',
          padding: '14px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface)',
          color: 'var(--rb-text)',
          fontSize: '14px',
          lineHeight: 1.6,
          fontFamily: 'inherit',
        }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: '10px' }}>
        <StatTile label="Structure Score" value={`${score.overallScore}/100`} accent="#059669" />
        <StatTile label="Words / Paragraphs" value={`${score.wordCount} / ${score.paragraphCount}`} accent="#670626" />
        <StatTile label="Transitions" value={score.transitionCount} accent="#2563eb" />
        <StatTile label="Citations / DOIs" value={score.citationCount} accent="#0f766e" />
        <StatTile label="Grade Level" value={`Gr. ${score.fleschKincaidGrade}`} accent="#7c3aed" />
      </div>

      <div
        style={{
          padding: '14px 16px',
          borderRadius: '12px',
          border: '1px solid var(--rb-border)',
          background: 'var(--rb-surface-cream)',
          display: 'flex',
          flexDirection: 'column',
          gap: '10px',
        }}
      >
        <div style={{ fontSize: '12px', fontWeight: 700, color: 'var(--rb-text-secondary)', textTransform: 'uppercase' }}>
          Academic Structure Audit ({score.readabilityLabel})
        </div>
        {score.checks.map((item) => (
          <div key={item.label} style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            {item.passed ? (
              <CheckCircle2 size={17} color="#059669" style={{ marginTop: '2px', flexShrink: 0 }} />
            ) : (
              <AlertCircle size={17} color="#d97706" style={{ marginTop: '2px', flexShrink: 0 }} />
            )}
            <div>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--rb-text)' }}>
                {item.label}
              </div>
              <div style={{ fontSize: '12px', color: 'var(--rb-text-secondary)' }}>{item.detail}</div>
            </div>
          </div>
        ))}
      </div>

      <StudioFunnelBar
        text={text}
        onSendToStudio={onSendToStudio}
        label="Polish Academic Tone & Flow in Studio"
      />
    </div>
  );
};
