import type { PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { PreviewStep, SoundService } from '../sound/services';
import { keyId } from './tool-keys';
import type { ToolKey } from './tool-keys';

const PREVIEW_VOLUME = 60;
// Without a set-instrument in the tool block's mouth, the keys play music's default instrument.
export const DEFAULT_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'music-keyboard';
const DRUM_START = 'drums.';
// A drum plays as recorded, so a press hits it for this long, however long the key is held.
const DRUM_HIT_SECONDS = 0.5;

function findSound(api: PluginApi): SoundService {
  return api.services.get<SoundService>('sound');
}

/** The drums the sound service knows, by their id, like `snare`; none when the drums plugin is off. */
export function listDrums(api: PluginApi): string[] {
  return findSound(api)
    .listInstruments()
    .filter((name) => name.startsWith(DRUM_START))
    .map((name) => name.slice(DRUM_START.length));
}

function hitDrum(api: PluginApi, drum: string, seconds: number): void {
  const instrument = `drums.${drum}`;
  findSound(api).hitNow({
    channel: PREVIEW_CHANNEL,
    instrument,
    length: seconds,
    volume: PREVIEW_VOLUME,
  });
}

// A key's note, without its length: a piano key in equal temperament from A4 = 440 Hz, or its hertz.
function noteOf(api: PluginApi, key: ToolKey & { kind: 'pitch' | 'hertz' }, instrument: string) {
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  const hz = key.kind === 'hertz' ? key.hertz : pitches.hertzOfSemitones(key.semitone);
  return { instrument, hz, volume: PREVIEW_VOLUME };
}

// Each held key has its own channel, so letting go of one key leaves the others of a chord sounding.
function channelOf(key: ToolKey): string {
  return `${PREVIEW_CHANNEL}/${keyId(key)}`;
}

/** A key's sound for this many seconds on the instrument: a drum key hits its drum. */
export function keySound(
  api: PluginApi,
  key: ToolKey,
  seconds: number,
  instrument: string,
): Omit<PreviewStep, 'seconds'> {
  const played = { channel: PREVIEW_CHANNEL, length: seconds };
  if (key.kind === 'drum') {
    const hit = { ...played, instrument: `drums.${key.drum}`, volume: PREVIEW_VOLUME };
    return { notes: [], hits: [hit] };
  }
  return { notes: [{ ...noteOf(api, key, instrument), ...played }], hits: [] };
}

/** Starts a key that sounds until `letGoOfKey`, as a piano key does while held. A drum key hits its drum. */
export function holdKey(api: PluginApi, key: ToolKey, instrument: string): void {
  if (key.kind === 'drum') {
    hitDrum(api, key.drum, DRUM_HIT_SECONDS);
    return;
  }
  findSound(api).holdNow({ ...noteOf(api, key, instrument), channel: channelOf(key) });
}

/** Lets go of a held key, so its sound fades out. A drum plays on to its end. */
export function letGoOfKey(api: PluginApi, key: ToolKey): void {
  if (key.kind !== 'drum') findSound(api).releaseNow(channelOf(key));
}
