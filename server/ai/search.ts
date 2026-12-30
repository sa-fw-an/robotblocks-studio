import { questionWords, searchWords } from './search-words.ts';

/** Something a question may be about, like a block or an example project, as the search reads it. */
type Searched = { title: string; text: string };

// The usual BM25 numbers: how fast a word's count stops adding, and how much a long text is held back.
const COUNT_SATURATION = 1.2;
const LENGTH_WEIGHT = 0.75;
// What the question names, like "repeat" or "set instrument", is almost always what it is about.
const NAMED_BONUS = 5;

/** An item, how often each of the question's words is in it, and how many words it has. */
type Counted<Item> = { item: Item; counts: Map<string, number>; length: number };

function countWords<Item extends Searched>(item: Item, wanted: ReadonlySet<string>): Counted<Item> {
  const words = searchWords(`${item.title} ${item.text}`);
  const counts = new Map<string, number>();
  for (const word of words) if (wanted.has(word)) counts.set(word, (counts.get(word) ?? 0) + 1);
  return { item, counts, length: words.length };
}

// How rare each word is across the items: a rare word says more about a match.
function findRarities(counted: readonly Counted<Searched>[]): Map<string, number> {
  const seen = new Map<string, number>();
  for (const { counts } of counted) {
    for (const word of counts.keys()) seen.set(word, (seen.get(word) ?? 0) + 1);
  }
  const rarity = (times: number) => Math.log(1 + (counted.length - times + 0.5) / (times + 0.5));
  return new Map([...seen].map(([word, times]) => [word, rarity(times)]));
}

/** The items that best match a question, best first, by BM25, the ranking most search engines start from.
 * Few enough items that no index is needed. */
export function findBest<Item extends Searched>(
  items: readonly Item[],
  question: string,
  most: number,
): Item[] {
  const words = questionWords(question);
  const counted = items.map((item) => countWords(item, words));
  const rarities = findRarities(counted);
  const averageLength =
    counted.reduce((sum, { length }) => sum + length, 0) / (counted.length || 1);

  function score({ item, counts, length }: Counted<Item>): number {
    let total = 0;
    for (const [word, count] of counts) {
      const rare = rarities.get(word) ?? 0;
      const lengthPart = 1 - LENGTH_WEIGHT + (LENGTH_WEIGHT * length) / averageLength;
      total += (rare * count * (COUNT_SATURATION + 1)) / (count + COUNT_SATURATION * lengthPart);
    }
    const titleWords = searchWords(item.title);
    const isNamed = titleWords.length > 0 && titleWords.every((word) => words.has(word));
    return isNamed ? total + NAMED_BONUS : total;
  }

  return counted
    .map((entry) => ({ item: entry.item, points: score(entry) }))
    .filter(({ points }) => points > 0)
    .sort((first, second) => second.points - first.points)
    .slice(0, most)
    .map(({ item }) => item);
}
