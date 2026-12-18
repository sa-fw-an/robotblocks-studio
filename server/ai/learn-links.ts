import { searchWords } from './search-words.ts';

/** A checked place to learn more, by its title. */
export type LearnLink = { title: string; url: string };

/** A place to learn more, with the words in a question that make it the right one. */
type Place = { words: readonly string[]; title: string; url: string };

const ABLETON = 'https://learningmusic.ableton.com/';
const MUSIC_LAB = 'https://musiclab.chromeexperiments.com/';
const THEORY = 'https://www.musictheory.net/lessons/';
const WIKI = 'https://simple.wikipedia.org/wiki/';

// Free lessons a learner plays with in the browser, the most specific first. Every address was opened by hand.
const PLAY: readonly Place[] = [
  {
    words: ['beat', 'beats', 'rhythm', 'drum', 'drums', 'tempo'],
    title: 'Make beats (Ableton)',
    url: `${ABLETON}make-beats/make-beats.html`,
  },
  {
    words: ['beat', 'beats', 'rhythm', 'drum', 'drums'],
    title: 'Rhythm (Chrome Music Lab)',
    url: `${MUSIC_LAB}Rhythm/`,
  },
  {
    words: ['bass', 'bassline'],
    title: 'Make basslines (Ableton)',
    url: `${ABLETON}make-basslines/make-basslines.html`,
  },
  {
    words: ['chord', 'chords', 'harmony', 'triad'],
    title: 'Chords (Ableton)',
    url: `${ABLETON}chords/chords.html`,
  },
  {
    words: ['minor', 'sad', 'horror', 'scary', 'spooky', 'dark'],
    title: 'Minor scales (Ableton)',
    url: `${ABLETON}notes-and-scales/minor-scales.html`,
  },
  {
    words: ['mode', 'modes', 'locrian', 'dorian', 'phrygian', 'lydian', 'mixolydian'],
    title: 'Modes (Ableton)',
    url: `${ABLETON}advanced-topics/modes.html`,
  },
  {
    words: ['scale', 'scales', 'key', 'major', 'happy'],
    title: 'Keys and scales (Ableton)',
    url: `${ABLETON}notes-and-scales/keys-and-scales.html`,
  },
  {
    words: ['arpeggio', 'arpeggios'],
    title: 'Arpeggios (Chrome Music Lab)',
    url: `${MUSIC_LAB}Arpeggios/`,
  },
  {
    words: ['harmonic', 'harmonics', 'overtone', 'frequency', 'hertz'],
    title: 'Harmonics (Chrome Music Lab)',
    url: `${MUSIC_LAB}Harmonics/`,
  },
  {
    words: ['melody', 'melodies', 'tune', 'notes'],
    title: 'Make melodies (Ableton)',
    url: `${ABLETON}make-melodies/make-melodies.html`,
  },
  {
    words: ['melody', 'melodies', 'tune'],
    title: 'Melody Maker (Chrome Music Lab)',
    url: `${MUSIC_LAB}Melody-Maker/`,
  },
  {
    words: ['song', 'verse', 'chorus', 'structure'],
    title: 'Song structure (Ableton)',
    url: `${ABLETON}song-structure/song-structure.html`,
  },
  {
    words: ['song', 'compose'],
    title: 'Song Maker (Chrome Music Lab)',
    url: `${MUSIC_LAB}Song-Maker/`,
  },
  {
    words: ['draw', 'drawing', 'art', 'shape', 'shapes', 'color', 'colour'],
    title: 'Kandinsky (Chrome Music Lab)',
    url: `${MUSIC_LAB}Kandinsky/`,
  },
];

// Short explanations to read, the most specific first.
const READ: readonly Place[] = [
  {
    words: ['polyrhythm', 'polyrhythms'],
    title: 'Polyrhythm (Simple Wikipedia)',
    url: `${WIKI}Polyrhythm`,
  },
  {
    words: ['syncopation', 'offbeat'],
    title: 'Syncopation (Simple Wikipedia)',
    url: `${WIKI}Syncopation`,
  },
  {
    words: ['dot', 'dotted', 'tie', 'tied'],
    title: 'Dots and ties (musictheory.net)',
    url: `${THEORY}14`,
  },
  {
    words: ['rest', 'rests', 'silence'],
    title: 'Rest duration (musictheory.net)',
    url: `${THEORY}13`,
  },
  {
    words: ['meter', 'measure', 'measures', 'bar', 'bars', 'time'],
    title: 'Measures and time signature (musictheory.net)',
    url: `${THEORY}12`,
  },
  {
    words: ['duration', 'value', 'quarter', 'eighth', 'half', 'whole'],
    title: 'Note duration (musictheory.net)',
    url: `${THEORY}11`,
  },
  {
    words: ['tempo', 'bpm', 'faster', 'slower', 'speed'],
    title: 'Tempo (Simple Wikipedia)',
    url: `${WIKI}Tempo`,
  },
  {
    words: ['drum', 'drums', 'kick', 'snare', 'cymbal'],
    title: 'Drum kit (Simple Wikipedia)',
    url: `${WIKI}Drum_kit`,
  },
  { words: ['beat', 'beats', 'rhythm'], title: 'Rhythm (Simple Wikipedia)', url: `${WIKI}Rhythm` },
  {
    words: ['interval', 'intervals', 'tritone', 'tritones', 'step', 'steps'],
    title: 'Intervals (musictheory.net)',
    url: `${THEORY}31`,
  },
  { words: ['seventh', 'sevenths'], title: 'Seventh chords (musictheory.net)', url: `${THEORY}45` },
  {
    words: ['chord', 'chords', 'triad', 'triads'],
    title: 'Introduction to chords (musictheory.net)',
    url: `${THEORY}40`,
  },
  { words: ['harmony'], title: 'Harmony (Simple Wikipedia)', url: `${WIKI}Harmony` },
  {
    words: ['minor', 'sad', 'horror', 'scary', 'spooky', 'dark'],
    title: 'The minor scales (musictheory.net)',
    url: `${THEORY}22`,
  },
  // A ")" in an address would end a Markdown link early, so it is written %29.
  {
    words: ['mode', 'modes', 'locrian', 'dorian', 'phrygian', 'lydian', 'mixolydian'],
    title: 'Mode (Simple Wikipedia)',
    url: `${WIKI}Mode_%28music%29`,
  },
  {
    words: ['pentatonic'],
    title: 'Pentatonic scale (Simple Wikipedia)',
    url: `${WIKI}Pentatonic_scale`,
  },
  { words: ['blues'], title: 'Blues (Simple Wikipedia)', url: `${WIKI}Blues` },
  {
    words: ['key', 'keys', 'sharp', 'sharps', 'flat', 'flats'],
    title: 'Key signatures (musictheory.net)',
    url: `${THEORY}24`,
  },
  {
    words: ['scale', 'scales', 'major', 'happy', 'solfege'],
    title: 'The major scale (musictheory.net)',
    url: `${THEORY}21`,
  },
  {
    words: ['arpeggio', 'arpeggios'],
    title: 'Arpeggio (Simple Wikipedia)',
    url: `${WIKI}Arpeggio`,
  },
  {
    words: ['loud', 'louder', 'soft', 'softer', 'volume', 'crescendo', 'dynamics'],
    title: 'Dynamics (Simple Wikipedia)',
    url: `${WIKI}Dynamics_%28music%29`,
  },
  {
    words: ['pitch', 'octave', 'octaves', 'frequency', 'hertz', 'high', 'low'],
    title: 'Pitch (Simple Wikipedia)',
    url: `${WIKI}Pitch_%28music%29`,
  },
  {
    words: ['bass', 'bassline'],
    title: 'Bass guitar (Simple Wikipedia)',
    url: `${WIKI}Bass_guitar`,
  },
  {
    words: ['melody', 'melodies', 'tune'],
    title: 'Melody (Simple Wikipedia)',
    url: `${WIKI}Melody`,
  },
  {
    words: ['lyrics', 'sing', 'words', 'singing'],
    title: 'Lyrics (Simple Wikipedia)',
    url: `${WIKI}Lyrics`,
  },
  {
    words: ['composer', 'composers', 'beethoven', 'bach', 'mozart', 'classical'],
    title: 'Composers (Classics for Kids)',
    url: 'https://www.classicsforkids.com/composers/',
  },
  {
    words: ['fractal', 'fractals', 'recursive', 'recursion'],
    title: 'Fractal (Simple Wikipedia)',
    url: `${WIKI}Fractal`,
  },
  { words: ['spiral', 'spirals'], title: 'Spiral (Simple Wikipedia)', url: `${WIKI}Spiral` },
  {
    words: ['shape', 'shapes', 'polygon', 'square', 'triangle', 'star', 'hexagon'],
    title: 'Polygon (Simple Wikipedia)',
    url: `${WIKI}Polygon`,
  },
  {
    words: ['music', 'song', 'songs', 'theory', 'notes'],
    title: 'Music lessons (Khan Academy)',
    url: 'https://www.khanacademy.org/humanities/music',
  },
];

// At most two places to play and two to read, so the model has a few good ones to choose from.
const MOST_OF_EACH = 2;

/** The checked places to learn more about a question: up to two to play with, and two to read. */
export function learnLinksFor(question: string): LearnLink[] {
  const words = new Set(searchWords(question));
  const matching = (places: readonly Place[]) =>
    places.filter((place) => place.words.some((word) => words.has(word))).slice(0, MOST_OF_EACH);
  return [...matching(PLAY), ...matching(READ)].map(({ title, url }) => ({ title, url }));
}

/** The rule that offers the model those places, or '' when none match. */
export function learnLinksRule(links: readonly LearnLink[]): string {
  if (links.length === 0) return '';
  const listed = links.map((link) => `- ${link.title}: ${link.url}`).join('\n');
  return `PLACES TO LEARN MORE, all checked:
${listed}
When the learner asks what something is or how to do something, and one of these would help them learn more, mention it as a Markdown link in your own words, like: Chrome Music Lab has a [rhythm toy](address) to play with. When they tell you about their project, or the answer is a quick fix, leave links out. Never use more than two, and never write any other link or address.`;
}
