import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { MusicTempoService } from '../music/services';
import type { NewBlock, ToolsService } from '../tools/services';
import type { Stair } from './stairs';
import { nearestPitch } from './stair-pitch';
import { readSetupStairs } from './stairs';

// v3 saves hertz with two decimals, as its stairs show them.
const HUNDREDTHS = 100;
const SECONDS_PER_MINUTE = 60;

/** The stairs the tool starts with, from the tool block that opened it; none opened it from Settings › Tools…. */
export function readStartingStairs(api: PluginApi, toolBlock: BlockId | undefined): Stair[] {
  const tools = api.services.get<ToolsService>('tools');
  return readSetupStairs(tools.listSetup(api.program.read(), toolBlock));
}

/** How long each stair sounds in a preview: one beat at the project's tempo (07 §7). */
export function beatSeconds(api: PluginApi): number {
  return SECONDS_PER_MINUTE / api.services.get<MusicTempoService>('music.tempo').projectTempo();
}

// v3 writes a pitch block when the stair is a pitch of the scale, else a hertz block (pitchstaircase.js _save).
function stairBlock(stair: Stair): NewBlock {
  const pitch = nearestPitch(stair.hz);
  if (pitch.cents === 0) {
    return { name: 'music.pitch', slots: { pitch: { name: pitch.name, octave: pitch.octave } } };
  }
  return { name: 'music.hertz', slots: { hz: Math.round(stair.hz * HUNDREDTHS) / HUNDREDTHS } };
}

/** Writes v3's "stair" action, holding a pitch or hertz block for each stair, highest first, in one edit step (05 §4.3). */
export function saveStairs(api: PluginApi, stairs: readonly Stair[]): void {
  const tools = api.services.get<ToolsService>('tools');
  const project = api.program.read();
  const word = api.text.find('actionName');
  const action: NewBlock = {
    name: 'logic.action',
    slots: { name: tools.freeActionName(project, word) },
    inside: { do: stairs.map(stairBlock) },
  };
  api.program.apply(tools.addStackStep(project, [action], 'pitch-staircase.steps.save'));
}
