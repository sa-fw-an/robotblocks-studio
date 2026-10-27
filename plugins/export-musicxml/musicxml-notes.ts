import type { Fraction } from '@rbs/plugin-api';
import type { ScoreDrum, ScorePitch, ScoreTuplet, WrittenNote } from '../score/services';

// MusicXML's name for each note head value, by the value's bottom: 4 is a quarter note.
const TYPE_NAMES: Record<number, string> = {
  1: 'whole',
  2: 'half',
  4: 'quarter',
  8: 'eighth',
  16: '16th',
  32: '32nd',
  64: '64th',
  128: '128th',
  256: '256th',
};
const QUARTERS_PER_WHOLE = 4;

/** Escapes text for an XML element or attribute. */
export function xmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** A note's length in divisions, MusicXML's unit: `divisions` of them make a quarter note. */
function durationIn(length: Fraction, divisions: number): number {
  return (length.top * QUARTERS_PER_WHOLE * divisions) / length.bottom;
}

function pitchElement(pitch: ScorePitch): string {
  const alter = pitch.alter === 0 ? '' : `<alter>${String(pitch.alter)}</alter>`;
  return `<pitch><step>${pitch.step}</step>${alter}<octave>${String(pitch.octave)}</octave></pitch>`;
}

function drumElement(drum: ScoreDrum): string {
  return `<unpitched><display-step>${drum.step}</display-step><display-octave>${String(drum.octave)}</display-octave></unpitched>`;
}

function timeModification(tuplet: ScoreTuplet | undefined): string {
  if (tuplet === undefined) return '';
  return `<time-modification><actual-notes>${String(tuplet.actual)}</actual-notes><normal-notes>${String(tuplet.normal)}</normal-notes></time-modification>`;
}

function notationsElement(ties: readonly string[], tuplet: ScoreTuplet | undefined): string {
  const notations = ties.map((type) => `<tied type="${type}"/>`);
  const place = tuplet?.place;
  if (place === 'first' || place === 'only') notations.push('<tuplet type="start"/>');
  if (place === 'last' || place === 'only') notations.push('<tuplet type="stop"/>');
  return notations.length === 0 ? '' : `<notations>${notations.join('')}</notations>`;
}

// The order MusicXML asks for: duration, tie, voice, type, dots, time-modification, then notations.
function afterSound(note: WrittenNote, wasTied: boolean, divisions: number): string {
  const ties = (wasTied ? ['stop'] : []).concat(note.isTiedToNext ? ['start'] : []);
  return [
    `<duration>${String(durationIn(note.length, divisions))}</duration>`,
    ...ties.map((type) => `<tie type="${type}"/>`),
    '<voice>1</voice>',
    `<type>${TYPE_NAMES[note.value.bottom] ?? 'quarter'}</type>`,
    '<dot/>'.repeat(note.dots),
    timeModification(note.tuplet),
    notationsElement(ties, note.tuplet),
  ].join('');
}

/** The `<note>` elements of one note head: one for each pitch or drum, the later ones marked as a chord. */
export function noteElements(note: WrittenNote, wasTied: boolean, divisions: number): string[] {
  const sounds = [...note.pitches.map(pitchElement), ...note.drums.map(drumElement)];
  const details = afterSound(note, wasTied, divisions);
  if (sounds.length === 0) return [`<note><rest/>${details}</note>`];
  return sounds.map(
    (sound, index) => `<note>${index === 0 ? '' : '<chord/>'}${sound}${details}</note>`,
  );
}
