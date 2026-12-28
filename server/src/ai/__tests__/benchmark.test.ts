import assert from 'assert';
import { linguisticEvaluator } from '../LinguisticEvaluator';
import { qualityGate } from '../QualityGate';
import { detectAIFingerprints, postProcessHumanizeText } from '../HumanizerPostProcessor';
import { sanitizeNGrams } from '../NGramSanitizer';

console.log('--- RUNNING LINGUISTIC & SEMANTIC EVALUATOR BENCHMARK ---');

const originalSource = 'At the beginning of the term, 860 female students from two public schools participated in the study. The incidence of dysmenorrhea increased significantly prior to medical examination.';

// Test 1: High quality human paraphrase
console.log('Testing Test 1: High quality human paraphrase...');
const goodParaphrase = '860 female students attending two state schools took part in the study at the start of the term. The occurrence of dysmenorrhea rose markedly before the medical exam.';
const res1 = linguisticEvaluator.evaluate(originalSource, goodParaphrase);
console.log('Test 1 Score:', res1.totalScore, 'Breakdown:', res1.breakdown);
assert(res1.passed === true, 'Test 1 should pass');
assert(res1.totalScore >= 85, 'Test 1 totalScore should be >= 85');
assert(res1.breakdown.semanticScore >= 90, 'Test 1 semanticScore should be >= 90');
assert(res1.metrics.directionalFlips.length === 0, 'Test 1 should have zero directional flips');
console.log('✓ Test 1 Passed: High-quality paraphrase correctly identified.');

// Test 2: Directional antonym flip (increased -> decreased)
console.log('\nTesting Test 2: Directional antonym flip (increased -> decreased)...');
const invertedParaphrase = '860 female students attending two state schools took part in the study at the start of the term. The occurrence of dysmenorrhea decreased markedly before the medical exam.';
const res2 = linguisticEvaluator.evaluate(originalSource, invertedParaphrase);
console.log('Test 2 Score:', res2.totalScore, 'Semantic:', res2.breakdown.semanticScore, 'Flips:', res2.metrics.directionalFlips);
assert(res2.passed === false, 'Test 2 should fail due to directional flip');
assert(res2.breakdown.semanticScore < 70, 'Test 2 semanticScore should be penalized (< 70)');
assert(res2.metrics.directionalFlips.length > 0, 'Test 2 should flag directional flip');
console.log('✓ Test 2 Passed: Semantic drift detected.');

// Test 3: Temporal inversion (prior to -> after)
console.log('\nTesting Test 3: Temporal inversion (prior to -> after)...');
const temporalInversion = '860 female students attending two state schools took part in the study at the start of the term. The occurrence of dysmenorrhea rose markedly after the medical exam.';
const res3 = linguisticEvaluator.evaluate(originalSource, temporalInversion);
console.log('Test 3 Score:', res3.totalScore, 'Semantic:', res3.breakdown.semanticScore, 'Flips:', res3.metrics.directionalFlips);
assert(res3.passed === false, 'Test 3 should fail due to temporal flip');
assert(res3.breakdown.semanticScore < 70, 'Test 3 semanticScore should be penalized');
console.log('✓ Test 3 Passed: Temporal relation drift detected.');

// Test 4: Verbatim copy check
console.log('\nTesting Test 4: Insufficient transformation (verbatim copy)...');
const res4 = linguisticEvaluator.evaluate(originalSource, originalSource);
console.log('Test 4 Score:', res4.totalScore, 'Transformation:', res4.breakdown.transformationScore);
assert(res4.passed === false, 'Test 4 should fail due to verbatim copy');
assert(res4.breakdown.transformationScore <= 50, 'Test 4 transformation score should be <= 50');
console.log('✓ Test 4 Passed: Pure copy-paste penalized.');

// Test 5: Robotic AI cliches
console.log('\nTesting Test 5: Robotic AI cliches...');
const roboticText = 'Furthermore, 860 female students from two state schools participated in this study. It is crucial to note that dysmenorrhea played a pivotal role as a testament to clinical factors.';
const res5Flu = linguisticEvaluator.evaluateFluency(roboticText);
console.log('Test 5 Fluency Score:', res5Flu.score, 'Issues:', res5Flu.issues);
assert(res5Flu.score < 80, 'Robotic text should have fluency score < 80');
console.log('✓ Test 5 Passed: AI discourse clichés penalized.');

// Test 6: QualityGate Factual Safety
console.log('\nTesting Test 6: QualityGate Factual Safety...');
const factEval = qualityGate.evaluateQuality(originalSource, goodParaphrase);
console.log('Test 6 QualityGate Passed:', factEval.passed, 'Score:', factEval.score);
assert(factEval.passed === true, 'QualityGate should pass for factual text');
console.log('✓ Test 6 Passed: Factual numbers preserved.');

// Test 7: HumanizerPostProcessor & Structural AI Fingerprint Detection
console.log('\nTesting Test 7: Anti-AI fingerprint detection & deterministic de-polishing...');
const aiPolishedSample = 'Furthermore, modern automation tools utilize advanced models — often in complex ways — to optimize workflows, thereby improving productivity. Moreover, it is crucial to note that teams do not need manual sorting anymore. Additionally, this system is not only fast but also reliable.';
const fpBefore = detectAIFingerprints(aiPolishedSample);
console.log('Fingerprints before post-processing:', fpBefore.matches.map(m => m.pattern));
assert(fpBefore.matches.length >= 6, 'Should detect lexical and structural AI tells');

const cleanedHumanize = postProcessHumanizeText(aiPolishedSample, { mode: 'humanize' });
console.log('Post-processed (humanize):', cleanedHumanize.text);
assert(cleanedHumanize.modified === true, 'Should clean up AI connectors, em-dashes, and contractions');
assert(!cleanedHumanize.text.includes('—'), 'Em-dashes should be removed');
assert(!/\bFurthermore\b/i.test(cleanedHumanize.text), 'Furthermore should be stripped/replaced');
assert(!/\butilize\b/i.test(cleanedHumanize.text), 'utilize should become use');
assert(!/thereby\s+improving/i.test(cleanedHumanize.text), 'thereby -ing tail should be rewritten naturally');
assert(!/\bnot\s+only\b[\s\S]+\bbut\s+also\b/i.test(cleanedHumanize.text), 'not only...but also tell should be eliminated');
assert(/\bdon't\b/i.test(cleanedHumanize.text), 'Humanize mode should contract do not -> don\'t');

const cleanedAcademic = postProcessHumanizeText('Teams do not need manual sorting.', { mode: 'academic' });
assert(!/\bdon't\b/i.test(cleanedAcademic.text), 'Academic mode must NOT inject contractions');

const uniformHumanizeEval = linguisticEvaluator.evaluateFluency(
  'Students finished their exams quickly. Teachers graded every paper carefully. Parents praised the steady progress.',
  'humanize'
);
console.log('Uniform rhythm burstiness SD:', uniformHumanizeEval.burstinessVariance.toFixed(2), 'Issues:', uniformHumanizeEval.issues);
assert(uniformHumanizeEval.issues.some(i => i.includes('sentence pacing')), 'Humanize mode should flag flat uniform sentence lengths');
console.log('✓ Test 7 Passed: Anti-AI fingerprint detection & post-processing verified.');

// Test 8: Turnitin 5/6-gram Patchwriting Decoupler (NGramSanitizer)
console.log('\nTesting Test 8: Turnitin N-Gram Patchwriting Sanitization...');
const srcPassage = 'During the second term of the academic year 2016/2017, 860 female students participated in a cross-sectional study associated with dysmenorrhea.';
const lazyOutput = 'Records confirm that during the second term of the academic year 2016/2017, 860 female students participated in a cross-sectional study associated with dysmenorrhea.';
const nGramRes = sanitizeNGrams(srcPassage, lazyOutput);
console.log('Sanitized text:', nGramRes.text);
console.log('Sanitized count:', nGramRes.sanitizedCount, 'Remaining >=6-grams:', nGramRes.detectedMatches.length);
assert(nGramRes.modified === true && nGramRes.sanitizedCount > 0, 'NGramSanitizer should actively decouple Turnitin patchwriting runs');
assert(nGramRes.detectedMatches.length === 0, 'Remaining 6-gram overlaps should be broken cleanly');
console.log('✓ Test 8 Passed: Turnitin patchwriting sequences decoupled.');

console.log('\n======================================================');
console.log('ALL 8 LINGUISTIC, ANTI-AI & TURNITIN BENCHMARK TESTS PASSED!');
console.log('======================================================');
