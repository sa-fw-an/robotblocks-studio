import type { ScoreDrum, ScorePart, WrittenNote } from '../score/services';
import { xmlText } from './xml-text';

/** Each sound of a drum part and its MusicXML instrument id, like `P2-I1`, in the order first played. */
export type DrumIds = Map<string, string>;

const DRUM_CHANNEL = 10;

/** True for a drum kit part and a percussion line, which have no key. */
export function isDrumPart(part: ScorePart): boolean {
  return part.clef === 'percussion' || part.clef === 'percussion-line';
}

function partDrums(part: ScorePart): ScoreDrum[] {
  const drums = part.measures.flatMap((measure) => measure.notes.flatMap((note) => note.drums));
  const byInstrument = new Map(drums.map((drum) => [drum.instrument, drum]));
  return [...byInstrument.values()];
}

/** The instrument id of each sound a part plays; ids are unique in the whole file, so they start with the part's id. */
export function drumIdsOf(part: ScorePart, partId: string): DrumIds {
  const drums = partDrums(part);
  return new Map(drums.map((drum, index) => [drum.instrument, `${partId}-I${String(index + 1)}`]));
}

// MusicXML names each sound of a drum part in the part list, so a notation program knows it.
/** The `<score-instrument>` elements of a part: one for each sound it plays, by its name. */
export function scoreInstruments(part: ScorePart, ids: DrumIds): string {
  return partDrums(part)
    .map((drum) => {
      const id = ids.get(drum.instrument) ?? '';
      return `<score-instrument id="${id}"><instrument-name>${xmlText(drum.name)}</instrument-name></score-instrument>`;
    })
    .join('');
}

// MusicXML counts drum keys from 1, so General MIDI's 36 is written 37.
/** The `<midi-instrument>` elements of a part: each sound it plays on the drum channel, 10, as its General MIDI drum key, so a notation program plays it. */
export function midiInstruments(part: ScorePart, ids: DrumIds): string {
  return partDrums(part)
    .map((drum) => {
      const id = ids.get(drum.instrument) ?? '';
      return `<midi-instrument id="${id}"><midi-channel>${String(DRUM_CHANNEL)}</midi-channel><midi-unpitched>${String(drum.midiKey + 1)}</midi-unpitched></midi-instrument>`;
    })
    .join('');
}

/** A drum's place on its staff, as MusicXML's `<unpitched>` writes it. */
export function unpitchedElement(drum: ScoreDrum): string {
  return `<unpitched><display-step>${drum.step}</display-step><display-octave>${String(drum.octave)}</display-octave></unpitched>`;
}

/** The `<notehead>` of a drum that isn't round, like `x` for a hi-hat. */
export function noteheadElement(drum: ScoreDrum): string {
  return drum.head === 'normal' ? '' : `<notehead>${drum.head}</notehead>`;
}

// A percussion line names its sound above the note, small, where the sound changes.
/** The words above each note of a percussion line: the first sound's name, then each new one. Empty for every note of another part. */
export function lineNameDirections(part: ScorePart): string[][] {
  let shown = '';
  return part.measures.map((measure) =>
    measure.notes.map((note: WrittenNote) => {
      const names = note.drums.map((drum) => drum.name).join(' + ');
      if (part.clef !== 'percussion-line' || names === '' || names === shown) return '';
      shown = names;
      return `<direction placement="above"><direction-type><words font-size="small">${xmlText(names)}</words></direction-type></direction>`;
    }),
  );
}
