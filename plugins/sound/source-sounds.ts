import { MIDDLE_C_HZ } from './instruments';
import { pickRecording } from './recordings';
import type { InstrumentSource, SynthName } from './services';
import type { VoiceSound } from './sound-output';

const NOISES: readonly SynthName[] = ['white-noise', 'pink-noise', 'brown-noise'];

// A drum or effect recording, or a noise, has no pitch of its own, so it can't play a tune.
export function isTuned(source: InstrumentSource): boolean {
  if (source.kind === 'unpitched-sample') return false;
  return source.kind !== 'synth' || !NOISES.includes(source.synth);
}

// The files an instrument loads before it can play.
export function filesOf(source: InstrumentSource): string[] {
  switch (source.kind) {
    case 'sample':
      return source.recordings.map((recording) => recording.url);
    case 'unpitched-sample':
      return [source.url];
    case 'synth':
    case 'designed-synth':
      return [];
  }
}

// A note on a sampled instrument plays the recording nearest its pitch, shifted to it.
function voiceSoundFor(source: InstrumentSource, hz: number): VoiceSound {
  switch (source.kind) {
    case 'sample':
      return { kind: 'sample', ...pickRecording(source.recordings, hz) };
    case 'unpitched-sample':
      return { kind: 'unpitched-sample', url: source.url };
    case 'synth':
      return { kind: 'synth', synth: source.synth };
    case 'designed-synth':
      return { kind: 'designed-synth', design: source.design };
  }
}

// What a note at `hz` plays on this instrument, and how loud its volume 50 is.
export function asNote(source: InstrumentSource, hz: number) {
  return { sound: voiceSoundFor(source, hz), hz, defaultVolume: source.defaultVolume };
}

// A hit has no pitch of its own: a synth plays its `hz`, a pitched recording plays middle C.
export function asHit(source: InstrumentSource) {
  return asNote(source, source.kind === 'synth' ? source.hz : MIDDLE_C_HZ);
}
