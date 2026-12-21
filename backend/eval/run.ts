import { existsSync, readFileSync } from 'fs';
import { resolve } from 'path';
import { CandidateRankerService } from '../src/search/candidate-ranker.service';
import { LlmScorerService } from '../src/search/llm-scorer.service';
import { GroqService } from '../src/shared/groq.service';
import { RawCandidate, SearchCriteria } from '../src/shared/types';

type EvalLabel = 'match' | 'partial' | 'reject';

interface EvalCase {
  id: string;
  description: string;
  label: EvalLabel | '';
  criteria: SearchCriteria;
  candidate: RawCandidate;
}

function loadRootEnv(): void {
  const envPath = resolve(__dirname, '../../.env');
  if (!existsSync(envPath)) return;

  const lines = readFileSync(envPath, 'utf-8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIndex = trimmed.indexOf('=');
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const rawVal = trimmed.slice(eqIndex + 1).trim();
    const val = rawVal.replace(/^["']|["']$/g, '');
    if (key && process.env[key] === undefined) {
      process.env[key] = val;
    }
  }
}

const delay = (ms: number) => new Promise(resolvePromise => setTimeout(resolvePromise, ms));

function predictWithRuleRanker(ranker: CandidateRankerService, evalCase: EvalCase): {
  predicted: EvalLabel;
  score: number | null;
  reasons: string[];
  usedFallback: boolean;
} {
  const ranked = ranker.rank([evalCase.candidate], evalCase.criteria);
  if (ranked.length === 0) {
    return { predicted: 'reject', score: null, reasons: [], usedFallback: false };
  }

  const top = ranked[0];
  const predicted: EvalLabel = top.matchScore >= 85 ? 'match' : 'partial';
  return {
    predicted,
    score: top.matchScore,
    reasons: top.matchReasons,
    usedFallback: false,
  };
}

async function main() {
  const useLlm = process.argv.includes('--llm');
  if (useLlm) {
    loadRootEnv();
  }

  const casesPath = resolve(__dirname, 'cases.json');
  const cases: EvalCase[] = JSON.parse(readFileSync(casesPath, 'utf-8'));
  const ranker = new CandidateRankerService();
  const llmScorer = useLlm ? new LlmScorerService(new GroqService(), ranker) : null;
  const delayMs = Number(process.env.EVAL_LLM_DELAY_MS ?? 1500);

  const labeledCases = cases.filter(
    (c): c is EvalCase & { label: EvalLabel } =>
      c.label === 'match' || c.label === 'partial' || c.label === 'reject',
  );
  const unlabeledCount = cases.length - labeledCases.length;

  let correct = 0;
  let falseAccepts = 0;
  let falseRejects = 0;
  let fallbackCount = 0;

  const wrongCases: Array<{
    id: string;
    description: string;
    expected: EvalLabel;
    predicted: EvalLabel;
    score: number | null;
    reasons: string[];
  }> = [];

  for (let i = 0; i < labeledCases.length; i++) {
    const c = labeledCases[i];
    let predicted: EvalLabel;
    let score: number | null;
    let reasons: string[];
    let usedFallback = false;

    if (llmScorer) {
      if (i > 0 && delayMs > 0) {
        await delay(delayMs);
      }
      const res = await llmScorer.scoreCandidate(c.candidate, c.criteria);
      predicted = res.label;
      score = res.ruleScore;
      reasons = res.reasons;
      usedFallback = res.usedFallback;
    } else {
      const res = predictWithRuleRanker(ranker, c);
      predicted = res.predicted;
      score = res.score;
      reasons = res.reasons;
    }

    if (usedFallback) {
      fallbackCount++;
    }

    if (predicted === c.label) {
      correct++;
    } else {
      if (c.label === 'reject' && (predicted === 'match' || predicted === 'partial')) {
        falseAccepts++;
      }
      if ((c.label === 'match' || c.label === 'partial') && predicted === 'reject') {
        falseRejects++;
      }
      wrongCases.push({
        id: c.id,
        description: c.description,
        expected: c.label,
        predicted,
        score,
        reasons,
      });
    }
  }

  console.log(`Mode:            ${useLlm ? 'LLM (with rule fallback)' : 'Rule Ranker'}`);
  console.log(`Total cases:     ${cases.length}`);
  console.log(`Labeled cases:   ${labeledCases.length}`);
  console.log(`Unlabeled cases: ${unlabeledCount}`);

  if (labeledCases.length === 0) {
    console.log('\nNo labeled cases found. Fill in "label" ("match" | "partial" | "reject") in backend/eval/cases.json and re-run.');
    return;
  }

  const accuracy = ((correct / labeledCases.length) * 100).toFixed(1);
  console.log(`Accuracy:        ${correct}/${labeledCases.length} (${accuracy}%)`);
  console.log(`False accepts:   ${falseAccepts}`);
  console.log(`False rejects:   ${falseRejects}`);
  if (useLlm) {
    console.log(`Fallbacks:       ${fallbackCount}/${labeledCases.length}`);
  }

  if (wrongCases.length > 0) {
    console.log(`\nWrong cases (${wrongCases.length}):`);
    for (const w of wrongCases) {
      console.log(
        `- [${w.id}] expected=${w.expected}, predicted=${w.predicted}, score=${w.score ?? 'N/A'} — ${w.description}`,
      );
      if (w.reasons.length > 0) {
        console.log(`  Reasons: ${w.reasons.join(' | ')}`);
      }
    }
  } else {
    console.log('\nAll labeled cases matched!');
  }
}

main();
