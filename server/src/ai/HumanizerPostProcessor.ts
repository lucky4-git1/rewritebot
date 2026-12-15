/**
 * Shared AI Fingerprint Detection & Deterministic Anti-AI Post-Processor
 *
 * Detects and strips high-probability LLM discourse cliches, structural tells
 * (em-dashes, participial tails, "not only...but also"), and stiff phrasing
 * without altering facts, numbers, citations, or proper nouns.
 */

export interface AIFingerprintMatch {
  pattern: string;
  matchedText: string;
  weight: number;
  category: 'lexical' | 'structural' | 'rhythm';
}

export interface PostProcessOptions {
  mode: string;
  customInstruction?: string;
  allowContractions?: boolean;
  stripEmDashes?: boolean;
  replaceTransitions?: boolean;
}

export interface PostProcessResult {
  text: string;
  modified: boolean;
  replacementsApplied: number;
}

/**
 * Shared pattern registry for AI cliches & detector triggers (ZeroGPT / GPTZero / Originality)
 */
export const AI_FINGERPRINT_PATTERNS: Array<{
  regex: RegExp;
  label: string;
  weight: number;
  category: 'lexical' | 'structural';
}> = [
  // Formulaic discourse connectors
  { regex: /\bfurthermore\b/gi, label: 'furthermore', weight: 15, category: 'lexical' },
  { regex: /\bmoreover\b/gi, label: 'moreover', weight: 15, category: 'lexical' },
  { regex: /\badditionally\b/gi, label: 'additionally', weight: 12, category: 'lexical' },
  { regex: /\bconsequently\b/gi, label: 'consequently', weight: 10, category: 'lexical' },
  { regex: /\bnotably\b/gi, label: 'notably', weight: 10, category: 'lexical' },
  { regex: /\bin\s+conclusion\b/gi, label: 'in conclusion', weight: 15, category: 'lexical' },
  { regex: /\bto\s+summarize\b/gi, label: 'to summarize', weight: 15, category: 'lexical' },
  { regex: /\bit\s+is\s+crucial\s+to\s+note\b/gi, label: 'it is crucial to note', weight: 18, category: 'lexical' },
  { regex: /\bit\s+is\s+worth\s+noting\b/gi, label: 'it is worth noting', weight: 18, category: 'lexical' },
  { regex: /\bit['’]s\s+worth\s+mentioning\b/gi, label: "it's worth mentioning", weight: 14, category: 'lexical' },
  { regex: /\bin\s+essence\b/gi, label: 'in essence', weight: 12, category: 'lexical' },
  { regex: /\bwhen\s+it\s+comes\s+to\b/gi, label: 'when it comes to', weight: 10, category: 'lexical' },

  // Top RLHF / ChatGPT / Qwen / Llama buzzwords
  { regex: /\bplays\s+a\s+(?:pivotal|crucial|vital)\s+role\b/gi, label: 'plays a pivotal/crucial role', weight: 18, category: 'lexical' },
  { regex: /\bserves\s+as\s+a\s+testament\b/gi, label: 'serves as a testament', weight: 18, category: 'lexical' },
  { regex: /\btestament\s+to\b/gi, label: 'testament to', weight: 14, category: 'lexical' },
  { regex: /\bdelv(?:e|es|ed|ing)\s+into\b/gi, label: 'delve into', weight: 18, category: 'lexical' },
  { regex: /\ba\s+beacon\s+of\b/gi, label: 'a beacon of', weight: 16, category: 'lexical' },
  { regex: /\btapestry\s+of\b/gi, label: 'tapestry of', weight: 18, category: 'lexical' },
  { regex: /\bmultifaceted\b/gi, label: 'multifaceted', weight: 15, category: 'lexical' },
  { regex: /\bunderscor(?:e|es|ed|ing)\b/gi, label: 'underscore', weight: 12, category: 'lexical' },
  { regex: /\bfoster(?:s|ed|ing)?\b/gi, label: 'foster', weight: 10, category: 'lexical' },
  { regex: /\bleverag(?:e|es|ed|ing)\b/gi, label: 'leverage', weight: 10, category: 'lexical' },
  { regex: /\butiliz(?:e|es|ed|ing)\b/gi, label: 'utilize', weight: 10, category: 'lexical' },
  { regex: /\bseamless(?:ly)?\b/gi, label: 'seamless', weight: 12, category: 'lexical' },
  { regex: /\bparamount\b/gi, label: 'paramount', weight: 12, category: 'lexical' },
  { regex: /\bmyriad\b/gi, label: 'myriad', weight: 12, category: 'lexical' },
  { regex: /\bpivotal\b/gi, label: 'pivotal', weight: 12, category: 'lexical' },
  { regex: /\bembark(?:s|ed|ing)?\s+on\b/gi, label: 'embark on', weight: 12, category: 'lexical' },
  { regex: /\bever-evolving\b/gi, label: 'ever-evolving', weight: 14, category: 'lexical' },
  { regex: /\bdouble-edged\s+sword\b/gi, label: 'double-edged sword', weight: 14, category: 'lexical' },

  // Structural ZeroGPT / GPTZero syntax tells
  { regex: /\bnot\s+only\b[^.!?]{3,80}\bbut\s+also\b/gi, label: 'not only ... but also', weight: 14, category: 'structural' },
  { regex: /,\s*(?:thereby|thus|ultimately|effectively)\s+[a-z]+ing\b/gi, label: 'participial result tail (, thereby -ing)', weight: 15, category: 'structural' },
  { regex: /,\s*(?:ensuring|highlighting|underscoring|demonstrating|fostering|emphasizing)\s+(?:that|the|a|an)\b/gi, label: 'participial commentary tail', weight: 14, category: 'structural' },
  { regex: /—/g, label: 'em-dash', weight: 8, category: 'structural' },
];

/**
 * Inspect text for AI detector tells (0ms deterministic scan)
 */
export function detectAIFingerprints(text: string): {
  matches: AIFingerprintMatch[];
  totalPenalty: number;
  consecutiveSameStartCount: number;
} {
  const matches: AIFingerprintMatch[] = [];
  let totalPenalty = 0;

  for (const item of AI_FINGERPRINT_PATTERNS) {
    const found = Array.from(text.matchAll(item.regex));
    for (const m of found) {
      matches.push({
        pattern: item.label,
        matchedText: m[0],
        weight: item.weight,
        category: item.category,
      });
      totalPenalty += item.weight;
    }
  }

  // Check consecutive sentences starting with the exact same opening word
  const sentences = text.match(/[^.!?]+[.!?]+(?:\s|$)|[^.!?]+$/g) || [];
  let consecutiveSameStartCount = 0;
  let prevFirstWord = '';
  for (const s of sentences) {
    const firstWordMatch = s.trim().match(/^([a-zA-Z]+)/);
    const firstWord = firstWordMatch ? firstWordMatch[1].toLowerCase() : '';
    if (firstWord && firstWord === prevFirstWord) {
      consecutiveSameStartCount++;
    }
    prevFirstWord = firstWord;
  }

  if (consecutiveSameStartCount > 0) {
    matches.push({
      pattern: 'consecutive identical sentence openers',
      matchedText: `${consecutiveSameStartCount + 1} adjacent sentences`,
      weight: consecutiveSameStartCount * 6,
      category: 'rhythm',
    });
    totalPenalty += consecutiveSameStartCount * 6;
  }

  return { matches, totalPenalty, consecutiveSameStartCount };
}

/**
 * Match source capitalization pattern on replacement word
 */
function matchCase(source: string, target: string): string {
  if (!source) return target;
  if (source === source.toUpperCase() && source.length > 1) {
    return target.toUpperCase();
  }
  if (source[0] === source[0].toUpperCase()) {
    return target.charAt(0).toUpperCase() + target.slice(1);
  }
  return target.toLowerCase();
}

/**
 * Safely determine whether tone allows natural contractions
 */
function shouldUseContractions(mode: string, customInstruction?: string): boolean {
  const lowerMode = (mode || '').toLowerCase();
  const lowerCustom = (customInstruction || '').toLowerCase();

  if (lowerMode === 'academic' || lowerMode === 'formal' || lowerMode === 'shorten') {
    return false;
  }
  if (
    lowerCustom.includes('academic') ||
    lowerCustom.includes('scholarly') ||
    lowerCustom.includes('executive') ||
    lowerCustom.includes('formal') ||
    lowerCustom.includes('no contractions')
  ) {
    return false;
  }
  return lowerMode === 'humanize' || lowerMode === 'simple';
}

const CONTRACTION_RULES: Array<[RegExp, string]> = [
  [/\b(do)\s+(not)\b/gi, "don't"],
  [/\b(does)\s+(not)\b/gi, "doesn't"],
  [/\b(did)\s+(not)\b/gi, "didn't"],
  [/\b(can)\s+(not)\b|\b(cannot)\b/gi, "can't"],
  [/\b(will)\s+(not)\b/gi, "won't"],
  [/\b(would)\s+(not)\b/gi, "wouldn't"],
  [/\b(could)\s+(not)\b/gi, "couldn't"],
  [/\b(should)\s+(not)\b/gi, "shouldn't"],
  [/\b(is)\s+(not)\b(?!\s+only\b)/gi, "isn't"],
  [/\b(are)\s+(not)\b(?!\s+only\b)/gi, "aren't"],
  [/\b(was)\s+(not)\b(?!\s+only\b)/gi, "wasn't"],
  [/\b(were)\s+(not)\b(?!\s+only\b)/gi, "weren't"],
  [/\b(has)\s+(not)\b/gi, "hasn't"],
  [/\b(have)\s+(not)\b/gi, "haven't"],
  // Pronoun + verb contractions only when followed by another word (avoid trailing "it is.")
  [/\b(it)\s+(is)(?=\s+[a-z0-9])/gi, "it's"],
  [/\b(they)\s+(are)(?=\s+[a-z0-9])/gi, "they're"],
  [/\b(we)\s+(are)(?=\s+[a-z0-9])/gi, "we're"],
  [/\b(that)\s+(is)(?=\s+[a-z0-9])/gi, "that's"],
];

/**
 * Deterministic cleanup for residual AI-isms while strictly preserving grammar and meaning.
 */
export function postProcessHumanizeText(rawText: string, options: PostProcessOptions): PostProcessResult {
  let text = rawText;
  let replacementsApplied = 0;

  const stripEmDashes = options.stripEmDashes ?? true;
  const replaceTransitions = options.replaceTransitions ?? true;
  const allowContractions = options.allowContractions ?? shouldUseContractions(options.mode, options.customInstruction);

  // 1. Replace AI em-dashes with commas cleanly (preserving surrounding spaces)
  if (stripEmDashes && text.includes('—')) {
    const before = text;
    text = text.replace(/\s*—\s*/g, ', ');
    text = text.replace(/,\s*([.,;!?])/g, '$1');
    if (text !== before) replacementsApplied++;
  }

  // 2. Replace stiff formal/AI discourse transitions safely
  if (replaceTransitions) {
    // Strip combined or standalone AI meta-fillers first ("Moreover, it is crucial to note that ...")
    const prevLead = text;
    text = text.replace(
      /(^|[.!?]\s+)(?:(?:Furthermore|Moreover|Additionally),\s+)?(?:It\s+is\s+(?:crucial|important|worth)\s+(?:to\s+note|noting)\s+that|It['’]s\s+worth\s+mentioning\s+that)\s+([a-zA-Z])/gim,
      (_m, boundary, c: string) => {
        replacementsApplied++;
        return `${boundary}${c.toUpperCase()}`;
      }
    );
    if (text !== prevLead) replacementsApplied++;

    const rotatingOpeners = ['Also, ', 'Plus, ', ''];
    let openerIndex = 0;

    // Sentence-leading "Furthermore, X" / "Moreover, X" / "Additionally, X"
    text = text.replace(
      /(^|[.!?]\s+)(?:Furthermore|Moreover|Additionally),\s+([a-zA-Z])/gm,
      (_match, boundary, nextChar: string) => {
        const replacement = rotatingOpeners[openerIndex % rotatingOpeners.length];
        openerIndex++;
        replacementsApplied++;
        if (replacement === '') {
          return `${boundary}${nextChar.toUpperCase()}`;
        }
        return `${boundary}${replacement}${nextChar.toLowerCase()}`;
      }
    );

    // Safe 1-to-1 lexical de-pompifying
    const lexicalSwaps: Array<[RegExp, string]> = [
      [/\bin\s+order\s+to\b/gi, 'to'],
      [/\butilize\b/gi, 'use'],
      [/\butilizes\b/gi, 'uses'],
      [/\butilized\b/gi, 'used'],
      [/\butilizing\b/gi, 'using'],
      [/\ba\s+myriad\s+of\b/gi, 'many'],
      [/\bmyriad\b/gi, 'many'],
      [/\bin\s+spite\s+of\s+the\s+fact\s+that\b/gi, 'even though'],
      [/\bdue\s+to\s+the\s+fact\s+that\b/gi, 'because'],
    ];

    for (const [pattern, replacement] of lexicalSwaps) {
      const prev = text;
      text = text.replace(pattern, (matched) => matchCase(matched, replacement));
      if (text !== prev) replacementsApplied++;
    }
  }

  // 3. Apply natural contractions in conversational/natural/casual humanize modes
  if (allowContractions) {
    for (const [pattern, contracted] of CONTRACTION_RULES) {
      const prev = text;
      text = text.replace(pattern, (matched) => matchCase(matched, contracted));
      if (text !== prev) replacementsApplied++;
    }
  }

  // 4. Clean up whitespace artifacts without collapsing paragraph double-newlines
  text = text
    .replace(/[ \t]{2,}/g, ' ')
    .replace(/ +([.,!?;:])/g, '$1')
    .trim();

  return {
    text,
    modified: text !== rawText,
    replacementsApplied,
  };
}
