import { makeFraction } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import type { SongChange } from '../import-song/services';
import { defaultUnit, readMeter, readNoteLength, readTempo, readVoiceField } from './abc-fields';
import type { Meter, VoiceField } from './abc-fields';
import { readKeyField } from './abc-key';
import type { Signature } from './abc-key';

/** What a tune's header sets for all its voices, and the voices it names. */
export type TuneHeader = {
  title: string;
  signature: Signature;
  meter: Meter | 'none';
  unit: Fraction;
  isDrums: boolean;
  voices: VoiceField[];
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
};

const NO_SIGNATURE: Signature = { key: undefined, alters: {} };

function readFields(lines: readonly string[]): HeaderFields {
  const fields: HeaderFields = { voices: [] };
  for (const line of lines) {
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

/** Reads a tune's header lines. With no `M:` the tune is in free time; with no `L:` the unit note is
 * 1/16 for a meter under 3/4, else 1/8; with no `K:` there is no key signature. */
export function readHeader(lines: readonly string[]): TuneHeader {
  const fields = readFields(lines);
  const meter = readMeter(fields.meter ?? 'none') ?? 'none';
  const unit = readNoteLength(fields.unit ?? '') ?? defaultUnit(meter);
  const key = readKeyField(fields.key ?? '');
  const header = {
    title: fields.title ?? '',
    signature: key.signature ?? NO_SIGNATURE,
    meter,
    unit,
    isDrums: key.isDrums ?? false,
    voices: fields.voices,
  };
  const tempo = fields.tempo === undefined ? undefined : readTempo(fields.tempo, unit);
  return { ...header, changes: startChanges(header, tempo) };
}
