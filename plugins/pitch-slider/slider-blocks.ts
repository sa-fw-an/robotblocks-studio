import type { BlockId, NewBlock, PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';
import type { ToolsService } from '../tools/services';
import { readSetupFrequencies } from './frequencies';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'pitch-slider';
const PREVIEW_VOLUME = 50;
const SECONDS_PER_MINUTE = 60;
// Each slider is saved as a 1/8 note; the hertz keep two decimals, as the label shows.
const SAVED_NOTE_VALUE = '1/8';
const HUNDREDTHS = 100;

/** The sliders' starting frequencies, from the tool block that opened the tool; none opened it from Settings › Tools…. */
export function readStartingFrequencies(api: PluginApi, toolBlock: BlockId | undefined): number[] {
  const tools = api.services.get<ToolsService>('tools');
  return readSetupFrequencies(tools.listSetup(api.program.read(), toolBlock));
}

/** Plays a frequency now for `beats` beats at the project's tempo, as a preview. */
export function playTone(api: PluginApi, hz: number, beats: number): void {
  const tempo = api.services.get<MusicTempoService>('music.tempo').projectTempo();
  api.services.get<SoundService>('sound').playNow({
    channel: PREVIEW_CHANNEL,
    instrument: PREVIEW_INSTRUMENT,
    hz,
    length: (beats * SECONDS_PER_MINUTE) / tempo,
    volume: PREVIEW_VOLUME,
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
