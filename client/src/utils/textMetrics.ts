export interface DetailedTextStats {
  words: number;
  characters: number;
  charactersNoSpaces: number;
  sentences: number;
  paragraphs: number;
  readingTimeMinutes: number;
  speakingTimeMinutes: number;
  avgWordsPerSentence: number;
  longestSentenceWords: number;
  topKeywords: Array<{ word: string; count: number }>;
  fleschReadingEase: number;
  fleschKincaidGrade: number;
  readabilityLabel: string;
  passiveSentenceCount: number;
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'that', 'with', 'this', 'from', 'your', 'have', 'are',
  'was', 'were', 'will', 'been', 'being', 'into', 'they', 'their', 'what',
  'when', 'where', 'which', 'while', 'about', 'more', 'than', 'then', 'them',
  'some', 'such', 'only', 'also', 'very', 'just', 'like', 'can', 'could',
  'should', 'would', 'there', 'here', 'each', 'other', 'because', 'these',
]);

function countSyllables(word: string): number {
  const clean = word.toLowerCase().replace(/[^a-z]/g, '');
  if (clean.length <= 3) return clean.length > 0 ? 1 : 0;
  const trimmed = clean
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '')
    .replace(/^y/, '');
  const groups = trimmed.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function analyzeDetailedText(text: string): DetailedTextStats {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      words: 0,
      characters: 0,
      charactersNoSpaces: 0,
      sentences: 0,
      paragraphs: 0,
      readingTimeMinutes: 0,
      speakingTimeMinutes: 0,
      avgWordsPerSentence: 0,
      longestSentenceWords: 0,
      topKeywords: [],
      fleschReadingEase: 100,
      fleschKincaidGrade: 0,
      readabilityLabel: 'Ready',
      passiveSentenceCount: 0,
    };
  }

  const wordList = trimmed.match(/[\w'’-]+/g) || [];
  const words = wordList.length;
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, '').length;
  const sentenceList = trimmed.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [trimmed];
  const sentences = sentenceList.length;
  const paragraphs = trimmed.split(/\n\s*\n/).filter((p) => p.trim().length > 0).length;

  const sentenceLengths = sentenceList.map(
    (s) => (s.trim().match(/[\w'’-]+/g) || []).length
  );
  const longestSentenceWords = Math.max(0, ...sentenceLengths);
  const avgWordsPerSentence = Number((words / Math.max(1, sentences)).toFixed(1));

  // Syllable & Flesch–Kincaid metrics
  let syllables = 0;
  const freq = new Map<string, number>();
  for (const rawW of wordList) {
    syllables += countSyllables(rawW);
    const norm = rawW.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (norm.length >= 4 && !STOP_WORDS.has(norm)) {
      freq.set(norm, (freq.get(norm) || 0) + 1);
    }
  }

  const wordsPerSentence = words / Math.max(1, sentences);
  const syllablesPerWord = syllables / Math.max(1, words);
  const rawEase = 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord;
  const fleschReadingEase = Math.max(0, Math.min(100, Math.round(rawEase)));
  const rawGrade = 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59;
  const fleschKincaidGrade = Math.max(1, Math.min(18, Number(rawGrade.toFixed(1))));

  const readabilityLabel =
    fleschReadingEase >= 70
      ? 'Easy / Conversational'
      : fleschReadingEase >= 50
      ? 'Clear / Standard'
      : fleschReadingEase >= 30
      ? 'Academic / Technical'
      : 'Dense / Complex';

  const passiveRegex = /\b(?:am|is|are|was|were|be|been|being)\s+(?:[a-z]+ly\s+)?(?:[a-z]{3,}(?:ed|en)|built|done|found|given|known|made|seen|shown|taken|told|written)\b/i;
  const passiveSentenceCount = sentenceList.filter((s) => passiveRegex.test(s)).length;

  const topKeywords = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([word, count]) => ({ word, count }));

  return {
    words,
    characters,
    charactersNoSpaces,
    sentences,
    paragraphs,
    readingTimeMinutes: Number((words / 225).toFixed(1)),
    speakingTimeMinutes: Number((words / 140).toFixed(1)),
    avgWordsPerSentence,
    longestSentenceWords,
    topKeywords,
    fleschReadingEase,
    fleschKincaidGrade,
    readabilityLabel,
    passiveSentenceCount,
  };
}

export type TextTransformAction =
  | 'sentence'
  | 'title'
  | 'upper'
  | 'lower'
  | 'camel'
  | 'snake'
  | 'cleanSpaces'
  | 'stripInvisible'
  | 'dedupeLines';

const SMALL_TITLE_WORDS = new Set([
  'a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'nor', 'of', 'on', 'or', 'so', 'the', 'to', 'up', 'yet',
]);

export function applyTextTransform(input: string, action: TextTransformAction): string {
  switch (action) {
    case 'upper':
      return input.toUpperCase();
    case 'lower':
      return input.toLowerCase();
    case 'sentence':
      return input
        .toLowerCase()
        .replace(/(^\s*|[.!?]\s+)([a-z])/g, (_, prefix, ch) => prefix + ch.toUpperCase());
    case 'title': {
      const words = input.split(/(\s+)/);
      return words
        .map((part, idx) => {
          if (/^\s+$/.test(part) || !part) return part;
          const lower = part.toLowerCase();
          if (idx !== 0 && idx !== words.length - 1 && SMALL_TITLE_WORDS.has(lower)) {
            return lower;
          }
          return lower.charAt(0).toUpperCase() + lower.slice(1);
        })
        .join('');
    }
    case 'camel':
      return input
        .toLowerCase()
        .replace(/[^a-z0-9]+([a-z0-9])/g, (_, ch) => ch.toUpperCase())
        .replace(/^[A-Z]/, (ch) => ch.toLowerCase());
    case 'snake':
      return input
        .trim()
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[^a-zA-Z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .toLowerCase();
    case 'cleanSpaces':
      return input
        .replace(/[ \t]+/g, ' ')
        .replace(/\n{3,}/g, '\n\n')
        .split('\n')
        .map((l) => l.trim())
        .join('\n')
        .trim();
    case 'stripInvisible':
      return input.replace(/[\u200B-\u200D\uFEFF\u00AD\u2060]/g, '');
    case 'dedupeLines': {
      const seen = new Set<string>();
      return input
        .split(/\r?\n/)
        .filter((line) => {
          const key = line.trim();
          if (!key) return true;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
        .join('\n');
    }
    default:
      return input;
  }
}

export interface CitationMetadata {
  type: 'article' | 'website' | 'book';
  authors: string; // comma separated "First Last, Second Author"
  title: string;
  year: string;
  container: string; // Journal / Website Name / Publisher
  volume?: string;
  issue?: string;
  pages?: string;
  url?: string;
  doi?: string;
}

export function formatCitations(
  meta: CitationMetadata
): Record<'apa' | 'mla' | 'chicago' | 'harvard' | 'ieee' | 'bibtex', string> {
  const authorList = meta.authors
    .split(',')
    .map((a) => a.trim())
    .filter(Boolean);
  const year = meta.year.trim() || 'n.d.';
  const title = meta.title.trim() || 'Untitled Work';
  const container = meta.container.trim();
  const doiOrUrl = meta.doi?.trim()
    ? `https://doi.org/${meta.doi.trim().replace(/^https?:\/\/doi\.org\//i, '')}`
    : meta.url?.trim() || '';

  const formatApaAuthors = () => {
    if (authorList.length === 0) return '';
    return authorList
      .map((full) => {
        const parts = full.split(/\s+/);
        if (parts.length === 1) return parts[0];
        const last = parts[parts.length - 1];
        const initials = parts
          .slice(0, -1)
          .map((p) => `${p.charAt(0).toUpperCase()}.`)
          .join(' ');
        return `${last}, ${initials}`;
      })
      .join(', ');
  };

  const apaAuth = formatApaAuthors();
  const mlaAuth = authorList[0]
    ? (() => {
        const parts = authorList[0].split(/\s+/);
        const firstFormatted =
          parts.length > 1 ? `${parts[parts.length - 1]}, ${parts.slice(0, -1).join(' ')}` : parts[0];
        return authorList.length > 1 ? `${firstFormatted}, et al.` : firstFormatted;
      })()
    : '';

  const volIssue = [
    meta.volume ? `${meta.volume}` : '',
    meta.issue ? `(${meta.issue})` : '',
  ]
    .join('')
    .trim();

  const apa = [
    apaAuth ? `${apaAuth} ` : '',
    `(${year}). `,
    `${title}. `,
    container ? `${container}${volIssue ? `, ${volIssue}` : ''}${meta.pages ? `, ${meta.pages}` : ''}. ` : '',
    doiOrUrl,
  ]
    .join('')
    .trim();

  const mla = [
    mlaAuth ? `${mlaAuth}. ` : '',
    `"${title}." `,
    container ? `${container}, ` : '',
    meta.volume ? `vol. ${meta.volume}, ` : '',
    meta.issue ? `no. ${meta.issue}, ` : '',
    `${year}, `,
    meta.pages ? `pp. ${meta.pages}, ` : '',
    doiOrUrl ? `${doiOrUrl}.` : '',
  ]
    .join('')
    .replace(/,\s*$/, '.')
    .trim();

  const chicago = [
    mlaAuth ? `${mlaAuth}. ` : '',
    `${year}. `,
    `"${title}." `,
    container ? `${container} ` : '',
    volIssue ? `${volIssue}${meta.pages ? `: ${meta.pages}` : ''}. ` : '',
    doiOrUrl,
  ]
    .join('')
    .trim();

  const harvard = [
    apaAuth ? `${apaAuth} ` : '',
    `(${year}) `,
    `'${title}', `,
    container ? `${container}, ` : '',
    volIssue ? `${volIssue}, ` : '',
    meta.pages ? `pp. ${meta.pages}. ` : '',
    doiOrUrl ? `Available at: ${doiOrUrl}.` : '',
  ]
    .join('')
    .trim();

  const ieee = [
    authorList.length > 0 ? `${authorList.join(', ')}, ` : '',
    `"${title}," `,
    container ? `${container}, ` : '',
    meta.volume ? `vol. ${meta.volume}, ` : '',
    meta.issue ? `no. ${meta.issue}, ` : '',
    meta.pages ? `pp. ${meta.pages}, ` : '',
    `${year}.`,
    doiOrUrl ? ` [Online]. Available: ${doiOrUrl}` : '',
  ]
    .join('')
    .trim();

  const keyBase = (authorList[0]?.split(/\s+/).pop() || 'ref').toLowerCase().replace(/[^a-z0-9]/g, '');
  const bibType = meta.type === 'book' ? 'book' : meta.type === 'article' ? 'article' : 'misc';
  const bibtex = [
    `@${bibType}{${keyBase}${year},`,
    authorList.length > 0 ? `  author = {${authorList.join(' and ')}},` : '',
    `  title = {${title}},`,
    container ? `  ${meta.type === 'book' ? 'publisher' : 'journal'} = {${container}},` : '',
    `  year = {${year}},`,
    meta.volume ? `  volume = {${meta.volume}},` : '',
    meta.pages ? `  pages = {${meta.pages}},` : '',
    meta.doi ? `  doi = {${meta.doi}},` : meta.url ? `  url = {${meta.url}},` : '',
    `}`,
  ]
    .filter(Boolean)
    .join('\n');

  return { apa, mla, chicago, harvard, ieee, bibtex };
}
