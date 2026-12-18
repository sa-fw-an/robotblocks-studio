// Letters, digits and marks in any script, not only a to z, so "rápido" and Hindi words with vowel signs stay one word.
const WORD = /[\p{L}\p{N}\p{M}]+/gu;

// Question words match every document and drown out the words that matter.
const STOPWORDS = new Set(
  (
    'a an the and or of to in on for with is are was be it its this that how do does i my me ' +
    'you your can what when where why which make get use using want would could should will ' +
    'if so as at by from about into than then there their them they we our not no'
  ).split(' '),
);

/** The words of a text that a search counts: lower case, in one Unicode form, without question words. */
export function searchWords(text: string): string[] {
  // NFC, so a letter typed as one character or as a letter and a mark, like the Hindi ज़, is the same word.
  const words = text.normalize('NFC').toLowerCase().match(WORD) ?? [];
  return words.filter((word) => !STOPWORDS.has(word));
}

const TEMPO = 'tempo beats per minute';
const VOLUME = 'volume';
const REPEAT = 'repeat';

// Words learners use for things the blocks name differently: "make it faster" should find the tempo blocks.
const ENGLISH_SYNONYMS: Readonly<Record<string, string>> = {
  fast: TEMPO,
  faster: TEMPO,
  slow: TEMPO,
  slower: TEMPO,
  speed: TEMPO,
  quick: TEMPO,
  quicker: TEMPO,
  loud: VOLUME,
  louder: VOLUME,
  quiet: VOLUME,
  quieter: VOLUME,
  soft: VOLUME,
  softer: VOLUME,
  loop: 'repeat forever',
  again: REPEAT,
  twice: REPEAT,
};

// The documents are in English: these are everyday words for what learners ask about most, in Spanish,
// Portuguese, French, German and Hindi, each with the English the documents use.
const TRANSLATED: Readonly<Record<string, string>> = {
  [TEMPO]:
    'velocidad rápido lento despacio velocidade devagar vitesse vite rapide lent lente schnell ' +
    'schneller langsam langsamer geschwindigkeit गति तेज़ तेज धीमा धीमी धीरे',
  [VOLUME]: 'volumen fuerte suave fort doux laut lauter leise lautstärke आवाज़ आवाज',
  [REPEAT]:
    'repetir repite repita bucle répéter répète boucle wiederholen wiederhole schleife दोहराना दोहराओ दोहराएं',
  drum: 'tambor batería bateria tambour batterie trommel schlagzeug ढोल ड्रम',
  instrument: 'instrumento instrumentos वाद्य',
};

function translatedSynonyms(): Map<string, string> {
  const synonyms = new Map(Object.entries(ENGLISH_SYNONYMS));
  for (const [english, words] of Object.entries(TRANSLATED)) {
    for (const word of searchWords(words)) synonyms.set(word, english);
  }
  return synonyms;
}

const SYNONYMS = translatedSynonyms();

/** The words of a question, with the English words for any it has a synonym for. */
export function questionWords(question: string): Set<string> {
  const words = new Set(searchWords(question));
  for (const word of [...words]) {
    for (const synonym of searchWords(SYNONYMS.get(word) ?? '')) words.add(synonym);
  }
  return words;
}
