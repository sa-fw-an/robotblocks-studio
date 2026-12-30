import { getDb, textOf } from '../lib/db.ts';

// Counting reads every project, so everyone who opens Explore in the same few seconds gets one count.
const COUNT_EVERY_MS = 5000;
// What a project made without tags has in their place.
const NO_TAGS = 'default';

function countTags(): Map<string, number> {
  const rows = getDb()
    .prepare(
      `SELECT theme FROM projects WHERE visible = 1 AND theme IS NOT NULL AND TRIM(theme) <> ''`,
    )
    .all();
  const counts = new Map<string, number>();
  for (const row of rows) {
    const tags = textOf(row, 'theme')
      .split(',')
      .map((tag) => tag.trim().toLowerCase())
      .filter((tag) => tag !== '' && tag !== NO_TAGS);
    for (const tag of new Set(tags)) counts.set(tag, (counts.get(tag) ?? 0) + 1);
  }
  return new Map([...counts].sort((first, second) => second[1] - first[1]));
}

let kept = { counts: new Map<string, number>(), until: 0 };

/** How many published projects have each tag, most used first. At most five seconds old. */
export function getTagCounts(): Map<string, number> {
  const now = Date.now();
  if (now >= kept.until) kept = { counts: countTags(), until: now + COUNT_EVERY_MS };
  return kept.counts;
}
