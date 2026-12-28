import { analyzeTextHeatmap, type TextHeatmapReport } from '@rewritebot/shared';

const PASSIVE_REGEX =
  /\b(?:am|is|are|was|were|be|been|being)\s+(?:[a-z]+ly\s+)?(?:[a-z]{3,}(?:ed|en)|built|done|found|given|known|made|seen|shown|taken|told|written)\b/i;
const PASSIVE_REGEX_GLOBAL = new RegExp(PASSIVE_REGEX.source, 'gi');

function getWords(text: string): string[] {
  return text.match(/[\w'’-]+/g) || [];
}

function splitSentences(text: string): string[] {
  return text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [text];
}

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

  const wordList = getWords(trimmed);
  const words = wordList.length;
  const characters = text.length;
  const charactersNoSpaces = text.replace(/\s/g, '').length;
  const sentenceList = splitSentences(trimmed);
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

  const passiveSentenceCount = sentenceList.filter((s) => PASSIVE_REGEX.test(s)).length;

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

export interface PassiveAndFillerSentence {
  text: string;
  isPassive: boolean;
  passiveMatches: string[];
  weakMatches: string[];
}

export interface PassiveAndFillerAnalysis {
  totalSentences: number;
  passiveCount: number;
  passivePercent: number;
  weakWordCount: number;
  topWeakWords: Array<{ word: string; count: number }>;
  sentences: PassiveAndFillerSentence[];
}

const WEAK_FILLER_REGEX =
  /\b(very|really|basically|actually|literally|quite|rather|somewhat|in order to|due to the fact that|at this point in time|a lot of|just|simply|perhaps|maybe)\b/gi;

export function analyzePassiveAndFillers(text: string): PassiveAndFillerAnalysis {
  const trimmed = text.trim();
  if (!trimmed) {
    return {
      totalSentences: 0,
      passiveCount: 0,
      passivePercent: 0,
      weakWordCount: 0,
      topWeakWords: [],
      sentences: [],
    };
  }

  const rawSentences = splitSentences(trimmed);
  const weakFreq = new Map<string, number>();
  let passiveCount = 0;
  let weakWordCount = 0;

  const sentences: PassiveAndFillerSentence[] = rawSentences.map((sentence) => {
    const passiveMatches = sentence.match(PASSIVE_REGEX_GLOBAL) || [];
    const weakMatches = sentence.match(WEAK_FILLER_REGEX) || [];
    const isPassive = passiveMatches.length > 0;
    if (isPassive) passiveCount += 1;

    for (const w of weakMatches) {
      weakWordCount += 1;
      const key = w.toLowerCase();
      weakFreq.set(key, (weakFreq.get(key) || 0) + 1);
    }

    return {
      text: sentence,
      isPassive,
      passiveMatches,
      weakMatches,
    };
  });

  const topWeakWords = Array.from(weakFreq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([word, count]) => ({ word, count }));

  return {
    totalSentences: sentences.length,
    passiveCount,
    passivePercent: sentences.length > 0 ? Math.round((passiveCount / sentences.length) * 100) : 0,
    weakWordCount,
    topWeakWords,
    sentences,
  };
}

export interface AIDetectorMetrics {
  heatmap: TextHeatmapReport;
  aiLikelihoodScore: number;
  verdict: 'Human-Likely' | 'Mixed / Lightly Edited' | 'AI-Likely';
  lexicalDiversityPercent: number;
  bigramRepetitionPercent: number;
  contractionRatePercent: number;
}

export function analyzeAIDetectorMetrics(text: string): AIDetectorMetrics {
  const heatmap = analyzeTextHeatmap(text);
  const words = getWords(text).map((w) => w.toLowerCase().replace(/^[^a-z0-9']+|[^a-z0-9']+$/gi, '')).filter(Boolean);
  const uniqueWords = new Set(words);
  const lexicalDiversityPercent = words.length > 0 ? Math.round((uniqueWords.size / words.length) * 100) : 0;

  const bigrams = new Map<string, number>();
  let repeatedBigrams = 0;
  for (let i = 0; i < words.length - 1; i++) {
    const bg = `${words[i]} ${words[i + 1]}`;
    const nextCount = (bigrams.get(bg) || 0) + 1;
    bigrams.set(bg, nextCount);
    if (nextCount > 1) repeatedBigrams += 1;
  }
  const bigramRepetitionPercent =
    words.length > 1 ? Math.round((repeatedBigrams / (words.length - 1)) * 100) : 0;

  const contractions = (text.match(/\b[a-z]+(?:n't|'re|'ve|'ll|'d|'m|'s)\b/gi) || []).length;
  const contractionRatePercent =
    heatmap.totalSentences > 0 ? Math.round((contractions / heatmap.totalSentences) * 100) : 0;

  const aiLikelihoodScore = Math.max(0, Math.min(100, 100 - heatmap.overallHumanConfidence));
  const verdict =
    aiLikelihoodScore <= 30
      ? 'Human-Likely'
      : aiLikelihoodScore <= 60
      ? 'Mixed / Lightly Edited'
      : 'AI-Likely';

  return {
    heatmap,
    aiLikelihoodScore,
    verdict,
    lexicalDiversityPercent,
    bigramRepetitionPercent,
    contractionRatePercent,
  };
}

export interface EssayStructureAnalysis {
  overallScore: number;
  wordCount: number;
  paragraphCount: number;
  avgParagraphWords: number;
  citationCount: number;
  transitionCount: number;
  fleschKincaidGrade: number;
  readabilityLabel: string;
  checks: Array<{ label: string; passed: boolean; detail: string }>;
}

const ACADEMIC_TRANSITION_REGEX =
  /\b(however|furthermore|moreover|consequently|therefore|meanwhile|in contrast|on the other hand|for example|for instance|additionally|specifically|in summary|overall|nevertheless|nonetheless|conversely|thus|similarly)\b/gi;

const CITATION_REGEX =
  /(\([A-Z][A-Za-z-]+(?:\s+(?:et al\.|&|and)\s+[A-Z][A-Za-z-]+)?,\s*\d{4}[a-z]?(?:,\s*p+\.\s*\d+)?\)|\[\d+(?:\s*[-–,]\s*\d+)*\]|https?:\/\/\S+|doi:\s*10\.\d{4,}\/\S+)/g;

export function analyzeEssayStructure(text: string): EssayStructureAnalysis {
  const detailed = analyzeDetailedText(text);
  const trimmed = text.trim();
  const paragraphs = trimmed ? trimmed.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean) : [];
  const paragraphCount = paragraphs.length;
  const avgParagraphWords =
    paragraphCount > 0 ? Math.round(detailed.words / paragraphCount) : 0;

  const transitionCount = (trimmed.match(ACADEMIC_TRANSITION_REGEX) || []).length;
  const citationCount = (trimmed.match(CITATION_REGEX) || []).length;

  const checks: Array<{ label: string; passed: boolean; detail: string }> = [
    {
      label: 'Substantial draft length',
      passed: detailed.words >= 120,
      detail: `${detailed.words} words (target: 120+ words for full structure evaluation)`,
    },
    {
      label: 'Paragraph pacing & breaks',
      passed: paragraphCount >= 2 && avgParagraphWords <= 160,
      detail:
        paragraphCount === 0
          ? 'No paragraphs detected'
          : `${paragraphCount} paragraph(s), avg ${avgParagraphWords} words (sweet spot: 50–150 words)`,
    },
    {
      label: 'Logical transition signposting',
      passed: detailed.sentences === 0 ? false : transitionCount >= Math.max(1, Math.floor(paragraphCount / 2)),
      detail: `${transitionCount} transition signal(s) found across ${paragraphCount || 1} paragraph(s)`,
    },
    {
      label: 'Academic readability balance',
      passed: detailed.fleschKincaidGrade >= 8 && detailed.fleschKincaidGrade <= 16,
      detail: `Grade ${detailed.fleschKincaidGrade} (${detailed.readabilityLabel})`,
    },
    {
      label: 'Active-voice discipline',
      passed:
        detailed.sentences === 0 ||
        detailed.passiveSentenceCount / detailed.sentences <= 0.3,
      detail: `${detailed.passiveSentenceCount} of ${detailed.sentences} sentences use passive constructions`,
    },
    {
      label: 'In-text citations / evidence markers',
      passed: citationCount > 0,
      detail:
        citationCount > 0
          ? `${citationCount} citation or DOI/URL reference(s) detected`
          : 'No APA/IEEE citations or DOIs detected yet',
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const overallScore = trimmed ? Math.round((passedCount / checks.length) * 100) : 0;

  return {
    overallScore,
    wordCount: detailed.words,
    paragraphCount,
    avgParagraphWords,
    citationCount,
    transitionCount,
    fleschKincaidGrade: detailed.fleschKincaidGrade,
    readabilityLabel: detailed.readabilityLabel,
    checks,
  };
}
