import { readFileSync } from 'fs';
import { resolve } from 'path';
import { CandidateRankerService } from '../src/search/candidate-ranker.service';
import { RawCandidate, SearchCriteria } from '../src/shared/types';

type EvalLabel = 'match' | 'partial' | 'reject';

interface EvalCase {
  id: string;
  description: string;
  label: EvalLabel | '';
  criteria: SearchCriteria;
  candidate: RawCandidate;
}

function predictLabel(ranker: CandidateRankerService, evalCase: EvalCase): {
  predicted: EvalLabel;
  score: number | null;
  reasons: string[];
} {
  const ranked = ranker.rank([evalCase.candidate], evalCase.criteria);
  if (ranked.length === 0) {
    return { predicted: 'reject', score: null, reasons: [] };
  }

  const top = ranked[0];
  const predicted: EvalLabel = top.matchScore >= 85 ? 'match' : 'partial';
  return {
    predicted,
    score: top.matchScore,
    reasons: top.matchReasons,
  };
}

function main() {
  const casesPath = resolve(__dirname, 'cases.json');
  const cases: EvalCase[] = JSON.parse(readFileSync(casesPath, 'utf-8'));
  const ranker = new CandidateRankerService();

  const labeledCases = cases.filter(
    (c): c is EvalCase & { label: EvalLabel } =>
      c.label === 'match' || c.label === 'partial' || c.label === 'reject',
  );
  const unlabeledCount = cases.length - labeledCases.length;

  let correct = 0;
  let falseAccepts = 0;
  let falseRejects = 0;

  const wrongCases: Array<{
    id: string;
    description: string;
    expected: EvalLabel;
    predicted: EvalLabel;
    score: number | null;
    reasons: string[];
  }> = [];

  for (const c of labeledCases) {
    const { predicted, score, reasons } = predictLabel(ranker, c);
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
