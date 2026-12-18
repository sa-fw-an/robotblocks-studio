import type { BlockId, NewBlock, PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { NoteBooking, PreviewStep, SoundService } from '../sound/services';
import type { ToolsService } from '../tools/services';
import { readSetupFrequencies } from './frequencies';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'pitch-slider';
const PREVIEW_VOLUME = 50;
const SECONDS_PER_MINUTE = 60;
// Each slider is saved as a 1/8 note; the hertz keep two decimals, as the label shows.
const SAVED_NOTE_VALUE = '1/8';
const HUNDREDTHS = 100;
// A beat is a quarter note, so a 1/8 note is half a beat.
const SAVED_NOTE_BEATS = 0.5;

/** The sliders' starting frequencies, from the tool block that opened the tool; none opened it from Settings › Tools…. */
export function readStartingFrequencies(api: PluginApi, toolBlock: BlockId | undefined): number[] {
  const tools = api.services.get<ToolsService>('tools');
  return readSetupFrequencies(tools.listSetup(api.program.read(), toolBlock));
}

// A tone of `beats` beats at the project's tempo.
function toneOf(api: PluginApi, hz: number, beats: number): Omit<NoteBooking, 'at'> {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  const length = (beats * SECONDS_PER_MINUTE) / tempo;
  return {
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz,
    length,
    volume: PREVIEW_VOLUME,
  };
}

/** Plays a frequency now for `beats` beats at the project's tempo, as a preview. */
export function playTone(api: PluginApi, hz: number, beats: number): void {
  api.services.get<SoundService>('sound').playNow(toneOf(api, hz, beats));
}

/** What Play sounds: each slider's frequency in turn, as long as the 1/8 note Save as action writes. */
export function playSteps(api: PluginApi, frequencies: readonly number[]): PreviewStep[] {
  return frequencies.map((hz) => {
    const tone = toneOf(api, hz, SAVED_NOTE_BEATS);
    return { seconds: tone.length, notes: [tone], hits: [] };
  });
}

function noteBlock(hz: number): NewBlock {
  const rounded = Math.round(hz * HUNDREDTHS) / HUNDREDTHS;
  return {
    name: 'music.note',
    slots: { value: SAVED_NOTE_VALUE },
    inside: { do: [{ name: 'music.hertz', slots: { hz: rounded } }] },
  };
}

/** Writes an action holding a 1/8 note of each slider's frequency, in order, in one edit step. */
export function saveFrequencies(
  api: PluginApi,
  frequencies: readonly number[],
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  const word = api.text.find('actionName');
  const blocks = frequencies.map(noteBlock);
  api.program.apply(
    tools.addActionStep(api.program.read(), { word, blocks }, 'pitch-slider.steps.save', toolBlock),
  );
}
