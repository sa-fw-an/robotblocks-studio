// Letters, digits and marks in any script, not only a to z, so "rápido" and Hindi words with vowel signs stay one word.
const WORD = /[\p{L}\p{N}\p{M}]+/gu;
// Chinese, Japanese and Thai put no spaces between words, so a dictionary has to find where each one ends.
const UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const WORD_ENDS = new Intl.Segmenter('en', { granularity: 'word' });

// Question words match every document and drown out the words that matter.
const STOPWORDS = new Set(
  (
    'a an the and or of to in on for with is are was be it its this that how do does i my me ' +
    'you your can what when where why which make add put get use using want would could should will ' +
    'if so as at by from about into than then there their them they we our not no'
  ).split(' '),
);

function splitUnspaced(word: string): string[] {
  if (!UNSPACED.test(word)) return [word];
  return [...WORD_ENDS.segment(word)].map(({ segment }) => segment);
}

/** The words of a text that a search counts: lower case, in one Unicode form, without question words. */
export function searchWords(text: string): string[] {
  // NFC, so a letter typed as one character or as a letter and a mark, like the Hindi ज़, is the same word.
  const words = text.normalize('NFC').toLowerCase().match(WORD) ?? [];
  return words.flatMap(splitUnspaced).filter((word) => !STOPWORDS.has(word));
}

const TEMPO = 'tempo speed bpm';
const VOLUME = 'volume loud quiet';
const REPEAT = 'repeat loop';

// Everyday words, each with English words the blocks have: for languages whose blocks have no search words,
// and for Spanish in an English app.
const TRANSLATED: Readonly<Record<string, string>> = {
  [TEMPO]:
    'velocidad rápido lento despacio velocidade devagar vitesse vite rapide lent lente schnell ' +
    'schneller langsam langsamer geschwindigkeit गति तेज़ तेज धीमा धीमी धीरे',
  [VOLUME]: 'volumen fuerte suave fort doux laut lauter leise leiser lautstärke आवाज़ आवाज',
  [REPEAT]:
    'repetir repite repita bucle répéter répète boucle wiederholen wiederhole schleife दोहराना दोहराओ दोहराएं',
  drum: 'tambor batería bateria tambour batterie trommel schlagzeug ढोल ड्रम',
  instrument: 'instrumento instrumentos वाद्य',
};

const SYNONYMS = new Map(
  Object.entries(TRANSLATED).flatMap(([english, words]) =>
    searchWords(words).map((word) => [word, searchWords(english)] as const),
  ),
);

/** The words of a question, with the English words for any it has a translation for. */
export function questionWords(question: string): Set<string> {
  const words = searchWords(question);
  return new Set([...words, ...words.flatMap((word) => SYNONYMS.get(word) ?? [])]);
}
