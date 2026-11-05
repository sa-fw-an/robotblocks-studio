import type { ConvertedProject } from './old-project';

/** Finds the words for one of this plugin's text keys: `api.text.find`. */
export type FindText = (key: string) => string;

function namesOf(oldNames: Iterable<string>): string {
  return [...oldNames].toSorted().join(', ');
}

// Every placeholder counts, but each old block's name is listed once.
function skippedLine(unsupported: ReadonlyMap<string, number>, findText: FindText): string {
  const count = [...unsupported.values()].reduce((sum, each) => sum + each, 0);
  const words = findText(count === 1 ? 'skippedOne' : 'skippedMany');
  return words.replace('{count}', String(count)).replace('{names}', namesOf(unsupported.keys()));
}

/** Lines for the open report: the old blocks this app doesn't have, the ones left out on purpose,
 * and the drum names played as the kick drum. */
export function describeConversion(converted: ConvertedProject, findText: FindText): string[] {
  const lines: string[] = [];
  if (converted.unsupported.size > 0) lines.push(skippedLine(converted.unsupported, findText));
  if (converted.leftOut.size > 0) {
    lines.push(findText('leftOut').replace('{names}', namesOf(converted.leftOut)));
  }
  if (converted.unknownDrums.size > 0) {
    lines.push(findText('unknownDrums').replace('{names}', namesOf(converted.unknownDrums)));
  }
  return lines;
}
