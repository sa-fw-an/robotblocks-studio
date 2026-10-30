import type { ExampleScore, Score } from './example-score.ts';

/** One example's comparison, as the run keeps it. */
export type ExampleResult = {
  file: string;
  title: string;
  isRandom: boolean;
  placeholders: string[];
  shapeShare: number;
  colorShare: number;
  scored: ExampleScore;
};

const SCORES: Score[] = ['same', 'small', 'different', 'broken', 'needs input'];
const PERCENT = 100;

function countLine(results: ExampleResult[]): string {
  const counts = SCORES.map(
    (score) =>
      `${score}: ${String(results.filter((result) => result.scored.score === score).length)}`,
  );
  return `${String(results.length)} examples. ${counts.join(', ')}.`;
}

// Table cells may not hold a bar or a new line.
function cell(text: string): string {
  return text.replaceAll('|', '/').replaceAll('\n', ' ');
}

function noteCounts(scored: ExampleScore): string {
  const { match } = scored;
  const counts = [
    match.v3Count,
    match.oursCount,
    match.matched,
    match.sameInstrument,
    match.sameLength,
  ];
  return `${counts.join('/')} Δ${match.medianGapMs.toFixed(0)}ms`;
}

function row(result: ExampleResult): string {
  const { file, isRandom, placeholders, scored } = result;
  const { match } = scored;
  const drawing = `${(result.shapeShare * PERCENT).toFixed(0)} / ${(result.colorShare * PERCENT).toFixed(0)}`;
  const missing = [...new Set(placeholders)].join(' ');
  const why = [...scored.reasons, match.firstDifference].filter((part) => part !== '').join(' · ');
  return `| ${[
    file.replace(/\.json$/, ''),
    `**${scored.score}**`,
    scored.notes,
    scored.drawing,
    scored.printed,
    scored.turtles,
    noteCounts(scored),
    drawing,
    isRandom ? 'yes' : '',
    missing,
    cell(why),
  ].join(' | ')} |`;
}

/** The whole table: counts, then one row per example. */
export function writeExampleReport(results: ExampleResult[]): string {
  return [
    '# Examples: ours compared with v3',
    '',
    countLine(results),
    '',
    'Notes: v3 / ours / matched (same pitch to 10 cents, same order in a voice) / same instrument / same length,',
    'and how much the gap between matched notes differs, as a median.',
    'Drawing: of all drawn pixels, the percent only one app drew / drawn by both in other colours.',
    'Random: the example picks random numbers or reads the time, so the runs may differ.',
    '',
    '| Example | Score | Notes | Drawing | Printed | Turtles | Notes detail | Drawing shape / colour % | Random | Missing blocks | First difference |',
    '|---|---|---|---|---|---|---|---|---|---|---|',
    ...results.map(row),
    '',
  ].join('\n');
}
