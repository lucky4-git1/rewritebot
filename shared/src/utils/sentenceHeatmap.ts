export interface AIFingerprintMatch {
  pattern: string;
  matchedText: string;
  weight: number;
  category: 'lexical' | 'structural' | 'rhythm';
}

export interface SentenceHeatmapItem {
  index: number;
  text: string;
  wordCount: number;
  risk: 'low' | 'medium' | 'high';
  score: number; // 0 (human) to 100 (high AI risk)
  reasons: string[];
  matchedPhrases: string[];
}

export interface TextHeatmapReport {
  totalSentences: number;
  lowRiskCount: number;
  mediumRiskCount: number;
  highRiskCount: number;
  overallHumanConfidence: number; // 0 - 100
  burstinessStdDev: number;
  sentences: SentenceHeatmapItem[];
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
 * Inspect full text for AI detector tells (0ms deterministic scan)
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
 * Analyze text sentence-by-sentence for inline AI-risk heatmap highlighting (0ms latency)
 */
export function analyzeTextHeatmap(text: string): TextHeatmapReport {
  const trimmed = (text || '').trim();
  if (!trimmed) {
    return {
      totalSentences: 0,
      lowRiskCount: 0,
      mediumRiskCount: 0,
      highRiskCount: 0,
      overallHumanConfidence: 100,
      burstinessStdDev: 0,
      sentences: [],
    };
  }

  const rawSentences = trimmed.match(/[^.!?]+[.!?]+(?:\s+|$)|[^.!?]+$/g) || [trimmed];
  const wordCounts = rawSentences.map(
    (s) => s.trim().split(/\s+/).filter(Boolean).length
  );

  const meanLen =
    wordCounts.reduce((acc, c) => acc + c, 0) / Math.max(1, wordCounts.length);
  const variance =
    wordCounts.reduce((acc, c) => acc + Math.pow(c - meanLen, 2), 0) /
    Math.max(1, wordCounts.length);
  const stdDev = Math.sqrt(variance);
  const flatCadence = wordCounts.length >= 4 && stdDev < 3.4;

  const sentences: SentenceHeatmapItem[] = [];
  let prevFirstWord = '';
  let sumRiskScore = 0;

  rawSentences.forEach((rawSentence, idx) => {
    const clean = rawSentence.trim();
    const wc = wordCounts[idx];
    let sentenceRiskScore = 0;
    const reasons: string[] = [];
    const matchedPhrases: string[] = [];

    for (const pattern of AI_FINGERPRINT_PATTERNS) {
      const hits = Array.from(clean.matchAll(pattern.regex));
      if (hits.length > 0) {
        sentenceRiskScore += pattern.weight * Math.min(2, hits.length);
        const categoryText =
          pattern.category === 'structural'
            ? `Structural AI tell: ${pattern.label}`
            : `Common AI phrase: "${pattern.label}"`;
        reasons.push(categoryText);
        for (const h of hits) {
          matchedPhrases.push(h[0]);
        }
      }
    }

    const firstWordMatch = clean.match(/^([a-zA-Z]+)/);
    const firstWord = firstWordMatch ? firstWordMatch[1].toLowerCase() : '';
    if (firstWord && firstWord === prevFirstWord) {
      sentenceRiskScore += 18;
      reasons.push(`Repeats previous sentence opener ("${firstWordMatch![1]}")`);
    }
    prevFirstWord = firstWord;

    // Uniform 16-28 word middle-length rhythm across consecutive sentences
    if (flatCadence && wc >= 14 && wc <= 28) {
      sentenceRiskScore += 16;
      reasons.push('Uniform sentence length across paragraph (low burstiness)');
    }

    // Triple-clause comma overload inside a single sentence
    const commaCount = (clean.match(/,/g) || []).length;
    if (commaCount >= 3 && wc >= 24) {
      sentenceRiskScore += 14;
      reasons.push('Multi-clause template rhythm (dense comma chaining)');
    }

    const clampedScore = Math.min(100, Math.max(0, Math.round(sentenceRiskScore)));
    const risk: 'low' | 'medium' | 'high' =
      clampedScore >= 36 ? 'high' : clampedScore >= 16 ? 'medium' : 'low';

    sumRiskScore += clampedScore;
    sentences.push({
      index: idx,
      text: rawSentence,
      wordCount: wc,
      risk,
      score: clampedScore,
      reasons,
      matchedPhrases,
    });
  });

  const lowRiskCount = sentences.filter((s) => s.risk === 'low').length;
  const mediumRiskCount = sentences.filter((s) => s.risk === 'medium').length;
  const highRiskCount = sentences.filter((s) => s.risk === 'high').length;
  const avgRisk = sumRiskScore / Math.max(1, sentences.length);
  const overallHumanConfidence = Math.max(15, Math.min(99, Math.round(100 - avgRisk * 0.9)));

  return {
    totalSentences: sentences.length,
    lowRiskCount,
    mediumRiskCount,
    highRiskCount,
    overallHumanConfidence,
    burstinessStdDev: Number(stdDev.toFixed(2)),
    sentences,
  };
}
