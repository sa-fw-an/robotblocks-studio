import { readFileSync } from 'node:fs';
import { DATA_FOLDER } from './block-specs.ts';
import { questionWords, searchWords } from './search-words.ts';

/** What a document tells: one block, one plugin with its blocks, or one example project. */
type DocumentKind = 'block' | 'plugin' | 'example';

/** One document the prompts quote, so answers name only blocks the app has. */
export type KnowledgeDocument = { id: string; kind: DocumentKind; title: string; text: string };

/** Finds the documents that best match a question. */
export type Knowledge = {
  search(question: string, most: number, kinds?: readonly DocumentKind[]): KnowledgeDocument[];
  // The card of one block by its full name, like music.note.
  block(name: string): KnowledgeDocument | undefined;
};

// The usual BM25 numbers: how fast a word's count stops adding, and how much a long document is held back.
const COUNT_SATURATION = 1.2;
const LENGTH_WEIGHT = 0.75;
// A block named in the question, like "repeat" or "set instrument", is almost always what it is about.
const NAMED_BLOCK_BONUS = 5;

/** A document's word counts, ready to score. */
type Counted = { document: KnowledgeDocument; counts: Map<string, number>; length: number };

function countWords(document: KnowledgeDocument): Counted {
  const words = searchWords(`${document.title} ${document.text}`);
  const counts = new Map<string, number>();
  for (const word of words) counts.set(word, (counts.get(word) ?? 0) + 1);
  return { document, counts, length: words.length };
}

// How rare each word is across the documents: a rare word says more about a match.
function rarities(counted: readonly Counted[]): Map<string, number> {
  const seenIn = new Map<string, number>();
  for (const { counts } of counted) {
    for (const word of counts.keys()) seenIn.set(word, (seenIn.get(word) ?? 0) + 1);
  }
  const total = counted.length;
  return new Map(
    [...seenIn].map(([word, seen]) => [word, Math.log(1 + (total - seen + 0.5) / (seen + 0.5))]),
  );
}

/** A search over the documents by BM25, the ranking most search engines start from. Small enough
 * that no index is needed. */
export function makeKnowledge(documents: readonly KnowledgeDocument[]): Knowledge {
  const counted = documents.map(countWords);
  const rarity = rarities(counted);
  const averageLength =
    counted.reduce((sum, { length }) => sum + length, 0) / (counted.length || 1);

  function score({ document, counts, length }: Counted, words: ReadonlySet<string>): number {
    let total = 0;
    for (const word of words) {
      const count = counts.get(word) ?? 0;
      const lengthPart = 1 - LENGTH_WEIGHT + (LENGTH_WEIGHT * length) / averageLength;
      total +=
        ((rarity.get(word) ?? 0) * count * (COUNT_SATURATION + 1)) /
        (count + COUNT_SATURATION * lengthPart);
    }
    const titleWords = searchWords(document.title);
    const isNamed = titleWords.length > 0 && titleWords.every((word) => words.has(word));
    return document.kind === 'block' && isNamed ? total + NAMED_BLOCK_BONUS : total;
  }

  return {
    search(question, most, kinds) {
      const words = questionWords(question);
      return counted
        .filter(({ document }) => kinds === undefined || kinds.includes(document.kind))
        .map((entry) => ({ document: entry.document, points: score(entry, words) }))
        .filter(({ points }) => points > 0)
        .sort((first, second) => second.points - first.points)
        .slice(0, most)
        .map(({ document }) => document);
    },
    block(name) {
      return documents.find((document) => document.id === `block:${name}`);
    },
  };
}

/** Reads `data/knowledge.json`, written by `build-knowledge.ts`. */
export function loadKnowledge(): Knowledge {
  const list: unknown = JSON.parse(readFileSync(new URL('knowledge.json', DATA_FOLDER), 'utf8'));
  if (!Array.isArray(list)) throw new Error('data/knowledge.json must hold a list of documents');
  // Our own file, written by build-knowledge.ts: its records have this shape.
  return makeKnowledge(list as KnowledgeDocument[]);
}

/** Documents as the prompts quote them: numbered, each with its title and kind. */
export function writeReference(documents: readonly KnowledgeDocument[]): string {
  return documents
    .map(
      (document, index) =>
        `[${String(index + 1)}] ${document.title} (${document.kind})\n${document.text}`,
    )
    .join('\n\n');
}
