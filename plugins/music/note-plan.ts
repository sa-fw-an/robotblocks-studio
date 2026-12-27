import { addFractions, makeFraction, multiplyFractions, subtractFractions } from '@rbs/plugin-api';
import type { Fraction } from '@rbs/plugin-api';
import { barAt, beatOfBar, countStartOf } from './bar-place';
import { findHelperStarts } from './beat-hooks';
import { followTempoEdits } from './follow-tempo';
import { notationOf } from './note-notation';
import { secondsAt, secondsFor, stretchAt } from './beat-time';
import musicMemory from './memory';
import type {
  MusicThreadMemory,
  NoteBeingBuilt,
  PlannedGlide,
  PlannedNeighbour,
  PlannedNote,
} from './memory';
import { pitchShiftOf } from './pitch-shift';
import type { Player } from './player';
import { swingGridOf } from './swing-grid';
import { instrumentOf, meterOf, tempoAt } from './thread-state';

// Sounds people can't hear are not played; the thread still keeps its timing.
const LOWEST_HEARD_HZ = 20;
const HIGHEST_HEARD_HZ = 20_000;
const LOWEST_VOLUME = 0;
const HIGHEST_VOLUME = 100;

type NoteSounds = Pick<
  PlannedNote,
  | 'block'
  | 'pitches'
  | 'drums'
  | 'instrument'
  | 'volume'
  | 'endVolume'
  | 'drumVolumes'
  | 'pan'
  | 'vibrato'
  | 'effects'
  | 'partials'
  | 'glide'
>;

// The note's first part and its neighbour each last one neighbour value.
const NEIGHBOUR_PARTS = makeFraction(2, 1);

// The neighbour value is made longer or shorter by the dots and tuplets around it. A note too short for both parts plays as it is.
function neighbourOf(
  thread: MusicThreadMemory,
  built: NoteBeingBuilt,
  bpm: number,
): PlannedNeighbour | null {
  if (thread.neighbour === null || built.neighbours.length === 0) return null;
  const partValue = multiplyFractions(thread.neighbour.value, thread.lengthFactor);
  const rest = subtractFractions(built.value, multiplyFractions(partValue, NEIGHBOUR_PARTS));
  if (rest.top <= 0) return null;
  return { pitches: built.neighbours, seconds: secondsFor(partValue, bpm) };
}

function soundLength(thread: MusicThreadMemory, bpm: number, noteSeconds: number): number {
  const articulation = thread.articulation;
  if (articulation === null) return noteSeconds;
  const seconds = secondsFor(articulation.length, bpm);
  if (articulation.kind === 'staccato') return Math.min(noteSeconds, seconds);
  return noteSeconds + seconds;
}

function vibratoOf(thread: MusicThreadMemory, bpm: number): PlannedNote['vibrato'] {
  if (thread.vibrato === null) return null;
  return { depth: thread.vibrato.intensity, rateHz: 1 / secondsFor(thread.vibrato.rate, bpm) };
}

/** A volume louder or softer by this much, kept from 0 to 100. */
export function changedVolume(volume: number, change: number): number {
  return Math.min(Math.max(volume + change, LOWEST_VOLUME), HIGHEST_VOLUME);
}

// A crescendo makes each note louder (or softer) than the one before it, every instrument's and drum's volume too.
function stepCrescendo(thread: MusicThreadMemory): void {
  const change = thread.crescendo;
  if (change === 0) return;
  thread.volume = changedVolume(thread.volume, change);
  for (const volumes of [thread.instrumentVolumes, thread.drumVolumes]) {
    for (const name of Object.keys(volumes))
      volumes[name] = changedVolume(volumes[name] ?? 0, change);
  }
}

// Inside a glide, each note slides in from the first pitch of the note before it.
function glideOf(
  thread: MusicThreadMemory,
  bpm: number,
  pitches: NoteSounds['pitches'],
): PlannedGlide | null {
  const glide = thread.glide;
  const first = pitches[0];
  if (glide === null || first === undefined) return null;
  const fromHz = glide.lastHz;
  glide.lastHz = first.hz;
  if (fromHz === null) return null;
  return { fromRatio: fromHz / first.hz, seconds: secondsFor(glide.length, bpm) };
}

// Each drum plays at its own volume from `set-drum-volume`, else at the thread's volume.
function drumVolumesOf(thread: MusicThreadMemory, drums: PlannedNote['drums'], volume: number) {
  return Object.fromEntries(drums.map(({ drum }) => [drum, thread.drumVolumes[drum] ?? volume]));
}

function soundsOf(player: Player, thread: MusicThreadMemory, built: NoteBeingBuilt, bpm: number) {
  const pitches = built.pitches.filter(({ hz }) => hz >= LOWEST_HEARD_HZ && hz <= HIGHEST_HEARD_HZ);
  const instrument = instrumentOf(player.settings, thread);
  const volume = thread.volume;
  const sounds: NoteSounds = {
    block: built.block,
    pitches,
    drums: built.drums,
    instrument,
    volume: thread.instrumentVolumes[instrument] ?? volume,
    endVolume: null,
    drumVolumes: drumVolumesOf(thread, built.drums, volume),
    pan: thread.pan,
    vibrato: vibratoOf(thread, bpm),
    effects: thread.effects,
    partials: thread.partials ?? [],
    glide: glideOf(thread, bpm, pitches),
  };
  stepCrescendo(thread);
  // A crescendo note ramps from its own volume to the next note's.
  if (thread.crescendo !== 0)
    sounds.endVolume = thread.instrumentVolumes[instrument] ?? thread.volume;
  return sounds;
}

// Notes in a tie don't wait, so the next one starts where the last tied note ends.
function nextStartTime(player: Player, thread: MusicThreadMemory): number {
  return thread.tied?.at(-1)?.end ?? player.ctx.now();
}

function placeNote(player: Player, thread: MusicThreadMemory, noteValue: Fraction) {
  const startTime = nextStartTime(player, thread);
  followTempoEdits(player.ctx, thread, startTime);
  const bpm = tempoAt(player.ctx, player.settings, thread, startTime);
  const stretch = stretchAt(thread, startTime, bpm);
  const before = thread.wholeNotesPlayed;
  const after = addFractions(before, noteValue);
  thread.wholeNotesPlayed = after;
  return { stretch, before, after, bpm };
}

/** Works out a built note's times and sounds at the thread's place in the music, and moves the place on. */
export function planNote(player: Player, built: NoteBeingBuilt): PlannedNote {
  const thread = player.ctx.memory(musicMemory);
  const { stretch, before, after, bpm } = placeNote(player, thread, built.value);
  const start = secondsAt(stretch, before);
  const end = secondsAt(stretch, after);
  const meter = meterOf(player.settings, thread);
  const countStart = countStartOf(thread);
  thread.beat = beatOfBar(before, countStart, meter);
  thread.bar = barAt(before, countStart, meter);
  return {
    ...soundsOf(player, thread, built, bpm),
    neighbour: neighbourOf(thread, built, bpm),
    heldPitches: [],
    tiedPitchBlocks: [],
    heldFromBlocks: [],
    shift: pitchShiftOf(thread),
    start,
    end,
    bpm,
    soundLength: soundLength(thread, bpm, end - start),
    swingGrid: swingGridOf(thread, meter),
    wholeNotesBefore: before,
    noteValue: built.value,
    helperStarts: findHelperStarts(player.ctx, thread, { stretch, before, after, meter }),
    notation: notationOf(thread),
    moves: [],
  };
}

/** Works out a note that lasts a number of seconds (`note-seconds`). Like a wait in seconds, it leaves the place in the music where it was. */
export function planSecondsNote(
  player: Player,
  built: NoteBeingBuilt,
  seconds: number,
): PlannedNote {
  const thread = player.ctx.memory(musicMemory);
  const start = nextStartTime(player, thread);
  followTempoEdits(player.ctx, thread, start);
  const bpm = tempoAt(player.ctx, player.settings, thread, start);
  const place = thread.wholeNotesPlayed;
  const stretch = { seconds: start, wholeNotes: place, bpm };
  const meter = meterOf(player.settings, thread);
  return {
    ...soundsOf(player, thread, built, bpm),
    neighbour: null,
    heldPitches: [],
    tiedPitchBlocks: [],
    heldFromBlocks: [],
    shift: pitchShiftOf(thread),
    start,
    end: start + seconds,
    bpm,
    soundLength: soundLength(thread, bpm, seconds),
    swingGrid: swingGridOf(thread, meter),
    wholeNotesBefore: place,
    noteValue: built.value,
    // It takes no room in the music, so no beat starts inside it; only "on every note" hooks start.
    helperStarts: findHelperStarts(player.ctx, thread, {
      stretch,
      before: place,
      after: place,
      meter,
    }),
    notation: notationOf(thread),
    moves: [],
  };
}
