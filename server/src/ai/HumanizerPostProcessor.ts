/**
 * Shared AI Fingerprint Detection & Deterministic Anti-AI Post-Processor
 *
 * Detects and strips high-probability LLM discourse cliches, structural tells
 * (em-dashes, participial tails, "not only...but also"), and stiff phrasing
 * without altering facts, numbers, citations, or proper nouns.
 */

import {
  AI_FINGERPRINT_PATTERNS,
  detectAIFingerprints,
  type AIFingerprintMatch,
} from '@rewritebot/shared';

export { AI_FINGERPRINT_PATTERNS, detectAIFingerprints };
export type { AIFingerprintMatch };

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
      [/\bin\s+today['’]s\s+fast-paced\s+(?:world|landscape|environment|era)\b/gi, 'today'],
    ];

    for (const [pattern, replacement] of lexicalSwaps) {
      const prev = text;
      text = text.replace(pattern, (matched) => matchCase(matched, replacement));
      if (text !== prev) replacementsApplied++;
    }

    // Break ZeroGPT / GPTZero syntactic tells (", thereby -ing" and "not only ... but also")
    const beforeThereby = text;
    text = text.replace(
      /,\s*(?:thereby|thus|effectively)\s+([a-z]+ing)\b/gi,
      ' while $1'
    );
    if (text !== beforeThereby) replacementsApplied++;

    const beforeNotOnly = text;
    text = text.replace(
      /\bnot\s+only\s+([^,.!?]{2,60}?)\s*,?\s*\bbut\s+also\b/gi,
      'both $1 and'
    );
    if (text !== beforeNotOnly) replacementsApplied++;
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
