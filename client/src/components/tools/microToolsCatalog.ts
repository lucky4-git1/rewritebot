import {
  Activity,
  BookMarked,
  Columns,
  FileOutput,
  FileText,
  Scissors,
  Sparkles,
  Type,
  type LucideIcon,
} from 'lucide-react';

export type MicroToolSlug =
  | 'word-counter'
  | 'readability-checker'
  | 'pdf-merge-split'
  | 'pdf-converter'
  | 'document-converter'
  | 'citation-generator'
  | 'text-cleaner'
  | 'text-compare';

export interface MicroToolDef {
  slug: MicroToolSlug;
  title: string;
  shortTitle: string;
  category: 'Writing & AI' | 'PDF & Docs' | 'Academic & Diff';
  tagline: string;
  seoTitle: string;
  seoDescription: string;
  accentColor: string;
  Icon: LucideIcon;
}

export const MICRO_TOOLS: MicroToolDef[] = [
  {
    slug: 'word-counter',
    title: 'Word & Character Counter',
    shortTitle: 'Word Counter',
    category: 'Writing & AI',
    tagline: 'Count words, characters, sentences, reading time, and top keyword density in real time.',
    seoTitle: 'Free Word Counter & Reading Time Calculator | RewriteBot',
    seoDescription:
      'Instant free word counter, character count, sentence length, keyword density, and reading time analyzer by RewriteBot.',
    accentColor: '#670626',
    Icon: FileText,
  },
  {
    slug: 'readability-checker',
    title: 'Readability & AI Risk Checker',
    shortTitle: 'AI Readability',
    category: 'Writing & AI',
    tagline: 'Check Flesch–Kincaid grade level, passive voice, and highlight AI-cliché sentences instantly.',
    seoTitle: 'Free AI Cliché & Readability Grade Checker | RewriteBot',
    seoDescription:
      'Free sentence-by-sentence AI tell heatmap, passive voice counter, and Flesch–Kincaid readability score calculator.',
    accentColor: '#d97706',
    Icon: Activity,
  },
  {
    slug: 'text-cleaner',
    title: 'Case Converter & Text Cleaner',
    shortTitle: 'Case & Clean',
    category: 'Writing & AI',
    tagline: 'Convert Title/Sentence/camel/snake case, strip hidden zero-width characters, and clean spacing.',
    seoTitle: 'Free Case Converter, Hidden Character Stripper & Text Cleaner | RewriteBot',
    seoDescription:
      'Convert text between Sentence case, AP Title Case, camelCase, snake_case, and remove invisible Unicode or duplicate lines.',
    accentColor: '#7c3aed',
    Icon: Type,
  },
  {
    slug: 'pdf-merge-split',
    title: 'PDF Merger & Page Splitter',
    shortTitle: 'PDF Merge & Split',
    category: 'PDF & Docs',
    tagline: 'Combine multiple PDFs or extract exact page ranges 100% privately inside your browser.',
    seoTitle: 'Free Private PDF Merger & Splitter (In-Browser) | RewriteBot',
    seoDescription:
      'Merge multiple PDFs or split specific page ranges locally in your browser. Zero uploads to any server.',
    accentColor: '#dc2626',
    Icon: Scissors,
  },
  {
    slug: 'pdf-converter',
    title: 'PDF to Text & Word (.docx)',
    shortTitle: 'PDF to Word/Text',
    category: 'PDF & Docs',
    tagline: 'Extract selectable text from multi-page PDFs into editable .docx, .txt, or RewriteBot Studio.',
    seoTitle: 'Free PDF to Word (.docx) & Text Extractor | RewriteBot',
    seoDescription:
      'Extract text from any PDF locally in your browser, download as Word (.docx) or plain text, or paraphrase it instantly.',
    accentColor: '#2563eb',
    Icon: FileOutput,
  },
  {
    slug: 'document-converter',
    title: 'Text & Markdown to PDF / Word',
    shortTitle: 'Text to PDF/DOCX',
    category: 'PDF & Docs',
    tagline: 'Export drafts and notes straight to clean PDF, Word (.docx), or Markdown files.',
    seoTitle: 'Free Text & Markdown to PDF and DOCX Converter | RewriteBot',
    seoDescription:
      'Convert plain text or Markdown documents into clean downloadable PDF or Microsoft Word (.docx) files instantly.',
    accentColor: '#059669',
    Icon: Sparkles,
  },
  {
    slug: 'citation-generator',
    title: 'Citation Generator + DOI Lookup',
    shortTitle: 'Citation Builder',
    category: 'Academic & Diff',
    tagline: 'Auto-fill metadata from any DOI and copy APA, MLA, Chicago, Harvard, IEEE, or BibTeX citations.',
    seoTitle: 'Free APA, MLA, Chicago, IEEE & BibTeX Citation Generator | RewriteBot',
    seoDescription:
      'Generate instant APA, MLA, Chicago, Harvard, IEEE, and BibTeX citations manually or via Crossref DOI lookup.',
    accentColor: '#0f766e',
    Icon: BookMarked,
  },
  {
    slug: 'text-compare',
    title: 'Text Diff & Word Compare',
    shortTitle: 'Text Compare',
    category: 'Academic & Diff',
    tagline: 'Highlight added, modified, and structurally rearranged phrases between two versions.',
    seoTitle: 'Free Side-by-Side Text Diff & Comparison Tool | RewriteBot',
    seoDescription:
      'Compare original and edited drafts word-by-word to inspect changed, unchanged, and restructured phrases.',
    accentColor: '#9333ea',
    Icon: Columns,
  },
];

export function getMicroToolBySlug(slug?: string): MicroToolDef {
  return MICRO_TOOLS.find((t) => t.slug === slug) || MICRO_TOOLS[0];
}
