import { makeFraction } from '@rbs/plugin-api';
import { endVoice, playBarLine, startEnding } from './abc-bar-lines';
import { playDecoration, playStaccato } from './abc-decorations';
import { playJump, shareJumps } from './abc-jumps';
import { readVoiceField } from './abc-fields';
import type { VoiceField } from './abc-fields';
import type { TuneHeader } from './abc-header';
import { isMidiLine } from './abc-midi';
import { playField, playMidi } from './abc-music-fields';
import { scanMusic } from './abc-scan';
import type { AbcToken } from './abc-tokens';
import { isFieldLine } from './abc-text';
import {
  newBar,
  playBarRest,
  playBroken,
  playGrace,
  playRest,
  playSound,
  startOverlay,
  startTuplet,
} from './abc-voice';
import type { AbcVoice, ReaderTools } from './abc-voice';

/** A tune's voices while its music is read, by id in the order they start, and the one being written. */
type TuneVoices = {
  header: TuneHeader;
  byId: Map<string, AbcVoice>;
  currentId: string;
  longRests: LongRests;
};

/** How many more bars the file's long rests, like `Z4`, may be written as, so a broken file never fills the memory. */
export type LongRests = { barsLeft: number };

const PLAIN_BAR_LINE = {
  kind: 'bar',
  endsRepeat: 0,
  startsRepeat: false,
  endsSection: false,
} as const;

// A voice on MIDI's drum channel is a drum part, whatever its clef.
function makeVoice(header: TuneHeader, field: VoiceField): AbcVoice {
  const midi = header.voiceMidi.get(field.id) ?? header.midi;
  return {
    name: field.name,
    isDrums: (field.isDrums ?? header.isDrums) || midi.isDrumChannel,
    isOneLineStaff: field.isOneLineStaff ?? false,
    octaveShift: field.octaveShift ?? header.octaveShift,
    midi,
    signature: header.signature,
    meter: header.meter,
    unit: header.unit,
    bars: [],
    bar: newBar([], false),
    at: makeFraction(0, 1),
    barAccidentals: new Map(),
    tiedAlters: new Map(),
    tuplet: undefined,
    broken: undefined,
    lastSound: undefined,
    graces: undefined,
    endings: [],
    volume: undefined,
    hairpin: undefined,
    isStaccato: false,
    isAccented: false,
  };
}

function addVoiceField(voice: AbcVoice, field: VoiceField): void {
  if (field.name !== '') voice.name = field.name;
  if (field.isDrums !== undefined) voice.isDrums = field.isDrums;
  if (field.isOneLineStaff === true) voice.isOneLineStaff = true;
  if (field.octaveShift !== undefined) voice.octaveShift = field.octaveShift;
}

// A voice starts with what the tune's header says of it, and what its `V:` field in the music adds.
function currentVoice(voices: TuneVoices, field?: VoiceField): AbcVoice {
  const id = voices.currentId;
  const named = voices.header.voices.find((each) => each.id === id);
  const found = voices.byId.get(id) ?? makeVoice(voices.header, named ?? { id, name: '' });
  voices.byId.set(id, found);
  if (field !== undefined) addVoiceField(found, field);
  return found;
}

function switchVoice(voices: TuneVoices, value: string): void {
  const field = readVoiceField(value);
  voices.currentId = field.id;
  currentVoice(voices, field);
}

// `Z4` is written as 4 bars, so a jump falls on the same bar in every voice. Past the file's
// limit the rest stays one long bar.
function playLongRest(voice: AbcVoice, bars: number, longRests: LongRests): void {
  const singleBars = Math.min(Math.max(bars - 1, 0), longRests.barsLeft);
  for (let bar = 0; bar < singleBars; bar++) {
    playBarRest(voice, 1);
    playBarLine(voice, PLAIN_BAR_LINE);
  }
  longRests.barsLeft -= singleBars;
  playBarRest(voice, bars - singleBars);
}

function playNotes(voice: AbcVoice, token: AbcToken, tools: ReaderTools): void {
  if (token.kind === 'sound') playSound(voice, token, tools);
  if (token.kind === 'rest') playRest(voice, token.length);
  if (token.kind === 'tuplet') startTuplet(voice, token);
  if (token.kind === 'broken') playBroken(voice, token.before, token.after);
  if (token.kind === 'grace') playGrace(voice, token);
  if (token.kind === 'staccato') playStaccato(voice);
  if (token.kind === 'decoration') playDecoration(voice, token.name, tools);
}

function playMarks(voice: AbcVoice, token: AbcToken): void {
  if (token.kind === 'field') playField(voice, token.name, token.value);
  if (token.kind === 'midi') playMidi(voice, token.line);
  if (token.kind === 'bar') playBarLine(voice, token);
  if (token.kind === 'ending') startEnding(voice, token.numbers);
  if (token.kind === 'overlay') startOverlay(voice);
  if (token.kind === 'jump') playJump(voice, token.jump);
}

function playToken(voices: TuneVoices, token: AbcToken, tools: ReaderTools): void {
  if (token.kind === 'field' && token.name === 'V') {
    switchVoice(voices, token.value);
    return;
  }
  const voice = currentVoice(voices);
  if (token.kind === 'barRest') playLongRest(voice, token.bars, voices.longRests);
  playNotes(voice, token, tools);
  playMarks(voice, token);
}

// A field on its own line in the music is read as the same field inline; lyrics (`w:`) and others are left out.
function lineTokens(line: string): AbcToken[] {
  if (isMidiLine(line)) return [{ kind: 'midi', line }];
  if (!isFieldLine(line)) return scanMusic(line);
  return [{ kind: 'field', name: line[0] ?? '', value: line.slice(2) }];
}

/** Reads a tune's music into its voices, in the order they start. Music before any `V:` field is
 * the first voice the header names, or the tune's one voice. */
export function readBody(
  header: TuneHeader,
  lines: readonly string[],
  tools: ReaderTools,
  longRests: LongRests,
): AbcVoice[] {
  const currentId = header.voices[0]?.id ?? '';
  const voices: TuneVoices = { header, byId: new Map(), currentId, longRests };
  for (const line of lines) {
    for (const token of lineTokens(line)) playToken(voices, token, tools);
  }
  const all = [...voices.byId.values()];
  for (const voice of all) endVoice(voice);
  shareJumps(all);
  return all;
}
