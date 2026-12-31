import type { PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';

const INSTRUMENT = 'sound.electronic-synth';
const CHANNEL = 'pitch-slider';
const VOLUME = 50;
const SECONDS_PER_MINUTE = 60;

function soundOf(api: PluginApi): SoundService {
  return api.services.get<SoundService>('sound');
}

/** The tool's tone at a frequency, without its length. */
export function toneFor(hz: number) {
  return { channel: CHANNEL, instrument: INSTRUMENT, hz, volume: VOLUME };
}

/** How many seconds this many quarter-note beats last at the project's tempo. */
export function beatSeconds(api: PluginApi, beats: number): number {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  return (beats * SECONDS_PER_MINUTE) / tempo;
}

/** How many seconds a sixteenth note, a quarter of a beat, lasts at the project's tempo. */
export function sixteenthSeconds(api: PluginApi): number {
  return beatSeconds(api, 0.25);
}

/** Plays a frequency now for this many seconds. */
export function playTone(api: PluginApi, hz: number, seconds: number): void {
  soundOf(api).playNow({ ...toneFor(hz), length: seconds });
}

/** Gets the tone's instrument ready, so the first drag already holds. */
export function loadTone(api: PluginApi): void {
  void soundOf(api).load([INSTRUMENT]);
}

/** One held tone while a slider is dragged: it starts, follows the slider, and ends when it is let go. */
export function holdTone(api: PluginApi, hz: number): void {
  soundOf(api).holdNow(toneFor(hz));
}

export function bendTone(api: PluginApi, hz: number): void {
  soundOf(api).bendNow(CHANNEL, hz);
}

export function letGoOfTone(api: PluginApi): void {
  soundOf(api).releaseNow(CHANNEL);
}
