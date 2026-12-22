import { childNamed, childrenNamed } from './xml-elements';

// An empty `<elision/>` leaves the sign to the program. The undertie is the usual one between two syllables on a note.
const UNDERTIE = '‿';
// What Phrase Maker prints for a note with no words, here a verse that is silent while a later one is sung.
const NO_WORDS = '...';
// A score with more verses than this is a broken file.
const MOST_VERSES = 20;

// The syllables of one `<lyric>`, joined where the singer runs them together.
function syllables(lyric: Element): string {
  const parts = [...lyric.children].filter((child) => ['text', 'elision'].includes(child.tagName));
  return parts
    .map((part) =>
      part.tagName === 'elision' && part.textContent.trim() === '' ? UNDERTIE : part.textContent,
    )
    .join('')
    .trim();
}

// A syllable whose word goes on in the next note ends with a hyphen. The last one on the note decides.
function lyricText(lyric: Element): string {
  if (childNamed(lyric, 'text') === undefined) return '';
  const text = syllables(lyric);
  const syllabic = childrenNamed(lyric, 'syllabic').at(-1)?.textContent.trim() ?? '';
  const isGoingOn = syllabic === 'begin' || syllabic === 'middle';
  return isGoingOn && text !== '' && !text.endsWith('-') ? `${text}-` : text;
}

/** The words sung on a note: a line for each verse, by its number, up to the last one sung there. */
export function noteLyrics(note: Element): string[] {
  const verses = new Map<number, string>();
  childrenNamed(note, 'lyric').forEach((lyric, index) => {
    const text = lyricText(lyric);
    // Some files name their verses, like `chorus`, so those count in the order written.
    const number = Number(lyric.getAttribute('number') ?? 1);
    const verse = Number.isInteger(number) && number >= 1 ? number : index + 1;
    if (text !== '' && verse <= MOST_VERSES) verses.set(verse, text);
  });
  const last = Math.max(0, ...verses.keys());
  return Array.from({ length: last }, (_verse, index) => verses.get(index + 1) ?? NO_WORDS);
}
