import { makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { SongChange } from '../import-song/services';
import { defaultUnit, readMeter, readNoteLength, readTempo, readVoiceField } from './abc-fields';
import type { Meter, VoiceField } from './abc-fields';
import { readKeyField } from './abc-key';
import type { Signature } from './abc-key';
import { isMidiLine, readMidiLine } from './abc-midi';
import type { VoiceMidi } from './abc-midi';

/** What a tune's header sets for all its voices, and the voices it names. */
export type TuneHeader = {
  title: string;
  signature: Signature;
  meter: Meter | 'none';
  unit: Fraction;
  isDrums: boolean;
  // How many octaves the header's clef moves each written note, like -1 for `treble-8`.
  octaveShift: number;
  voices: VoiceField[];
  // How MIDI plays every voice, and each voice the header's `%%MIDI` lines name, by voice id.
  midi: VoiceMidi;
  voiceMidi: Map<string, VoiceMidi>;
  // The tempo, key and meter the tune starts with, at time 0.
  changes: SongChange[];
};

/** The header's fields, each the last of its name; the title and voices keep their first. */
type HeaderFields = {
  title?: string;
  meter?: string;
  unit?: string;
  tempo?: string;
  key?: string;
  voices: VoiceField[];
  midi: VoiceMidi;
  voiceMidi: Map<string, VoiceMidi>;
};

const NO_SIGNATURE: Signature = { key: undefined, alters: {} };

// A `%%MIDI` line after a `V:` field in the header is that voice's; before any, every voice's.
function readHeaderMidi(fields: HeaderFields, line: string): void {
  const voice = fields.voices.at(-1);
  if (voice === undefined) {
    fields.midi = readMidiLine(fields.midi, line);
    return;
  }
  const before = fields.voiceMidi.get(voice.id) ?? fields.midi;
  fields.voiceMidi.set(voice.id, readMidiLine(before, line));
}

function readFields(lines: readonly string[]): HeaderFields {
  const midi = { program: undefined, isDrumChannel: false };
  const fields: HeaderFields = { voices: [], midi, voiceMidi: new Map() };
  for (const line of lines) {
    if (isMidiLine(line)) readHeaderMidi(fields, line);
    const value = line.slice(2).trim();
    const name = line[0];
    if (name === 'T') fields.title ??= value;
    if (name === 'M') fields.meter = value;
    if (name === 'L') fields.unit = value;
    if (name === 'Q') fields.tempo = value;
    if (name === 'K') fields.key = value;
    if (name === 'V') fields.voices.push(readVoiceField(value));
  }
  return fields;
}

function startChanges(
  header: Omit<TuneHeader, 'changes'>,
  tempo: number | undefined,
): SongChange[] {
  const at = makeFraction(0, 1);
  const changes: SongChange[] = [];
  if (tempo !== undefined) changes.push({ at, kind: 'tempo', quartersPerMinute: tempo });
  const { meter, signature } = header;
  if (meter !== 'none') {
    const beatValue = makeFraction(1, meter.bottom);
    changes.push({ at, kind: 'meter', beats: meter.beats, beatValue });
  }
  if (signature.key !== undefined && !header.isDrums) {
    changes.push({ at, kind: 'key', key: signature.key });
  }
  return changes;
}

// With no `K:` there is no key signature, no drum staff and no octave clef.
function headerKey(text: string): Pick<TuneHeader, 'signature' | 'isDrums' | 'octaveShift'> {
  const key = readKeyField(text);
  return {
    signature: key.signature ?? NO_SIGNATURE,
    isDrums: key.isDrums ?? false,
    octaveShift: key.octaveShift ?? 0,
  };
}

/** Reads a tune's header lines. With no `M:` the tune is in free time; with no `L:` the unit note is
 * 1/16 for a meter under 3/4, else 1/8; with no `K:` there is no key signature. */
export function readHeader(lines: readonly string[]): TuneHeader {
  const fields = readFields(lines);
  const meter = readMeter(fields.meter ?? 'none') ?? 'none';
  const unit = readNoteLength(fields.unit ?? '') ?? defaultUnit(meter);
  const header = {
    title: fields.title ?? '',
    ...headerKey(fields.key ?? ''),
    meter,
    unit,
    voices: fields.voices,
    midi: fields.midi,
    voiceMidi: fields.voiceMidi,
  };
  const tempo = fields.tempo === undefined ? undefined : readTempo(fields.tempo, unit);
  return { ...header, changes: startChanges(header, tempo) };
}
