import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { SoundService } from '../sound/services';
import type { NewBlock, ToolsService } from '../tools/services';
import { readSetupFrequencies } from './frequencies';

const PREVIEW_INSTRUMENT = 'sound.electronic-synth';
const PREVIEW_CHANNEL = 'pitch-slider';
const PREVIEW_VOLUME = 50;
const SECONDS_PER_MINUTE = 60;
// v3 saves each slider as a 1/8 note (pitchslider.js _save); the hertz keep two decimals, as the label shows.
const SAVED_NOTE_VALUE = '1/8';
const HUNDREDTHS = 100;

/** The sliders' starting frequencies, from the tool block that opened the tool; none opened it from Settings › Tools…. */
export function readStartingFrequencies(api: PluginApi, toolBlock: BlockId | undefined): number[] {
  const tools = api.services.get<ToolsService>('tools');
  return readSetupFrequencies(tools.listSetup(api.program.read(), toolBlock));
}

/** Plays a frequency now for `beats` beats at the project's tempo (07 §7), as a preview. */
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

/** Writes an action holding a 1/8 note of each slider's frequency, in order, in one edit step (05 §4.3). */
export function saveFrequencies(api: PluginApi, frequencies: readonly number[]): void {
  const tools = api.services.get<ToolsService>('tools');
  const project = api.program.read();
  const action: NewBlock = {
    name: 'logic.action',
    slots: { name: tools.freeActionName(project, api.text.find('actionName')) },
    inside: { do: frequencies.map(noteBlock) },
  };
  api.program.apply(tools.addStackStep(project, [action], 'pitch-slider.steps.save'));
}
