import { makeFraction } from '@rbs/plugin-api';
import { readMeter, readNoteLength, readTempo } from './abc-fields';
import { readKeyField } from './abc-key';
import { readMidiLine } from './abc-midi';
import type { AbcVoice } from './abc-voice';

// A drum staff has no key, so its key fields change no key.
function playKey(voice: AbcVoice, value: string): void {
  const field = readKeyField(value);
  if (field.isDrums !== undefined) voice.isDrums = field.isDrums;
  if (field.octaveShift !== undefined) voice.octaveShift = field.octaveShift;
  if (field.signature === undefined) return;
  voice.signature = field.signature;
  voice.barAccidentals = new Map();
  const key = field.signature.key;
  if (key !== undefined && !voice.isDrums)
    voice.bar.changes.push({ at: voice.at, kind: 'key', key });
}

/** A `K:`, `M:`, `L:` or `Q:` field in the music, on its own line or inline like `[K:D]`. Others are left out. */
export function playField(voice: AbcVoice, name: string, value: string): void {
  if (name === 'K') playKey(voice, value);
  if (name === 'M') {
    const meter = readMeter(value);
    if (meter !== undefined) voice.meter = meter;
    if (meter === undefined || meter === 'none') return;
    const beatValue = makeFraction(1, meter.bottom);
    voice.bar.changes.push({ at: voice.at, kind: 'meter', beats: meter.beats, beatValue });
  }
  if (name === 'L') voice.unit = readNoteLength(value) ?? voice.unit;
  if (name === 'Q') {
    const quartersPerMinute = readTempo(value, voice.unit);
    if (quartersPerMinute === undefined) return;
    voice.bar.changes.push({ at: voice.at, kind: 'tempo', quartersPerMinute });
  }
}

/** A `%%MIDI` line in the music, for the voice being written. A part plays one instrument, so a
 * program after the voice's first note is left out. Channel 10 makes it a drum part. */
export function playMidi(voice: AbcVoice, line: string): void {
  const midi = readMidiLine(voice.midi, line);
  const hasPlayed = voice.bar.notes.length > 0 || voice.bars.some((bar) => bar.notes.length > 0);
  voice.midi = hasPlayed ? { ...midi, program: voice.midi.program } : midi;
  if (midi.isDrumChannel) voice.isDrums = true;
}
