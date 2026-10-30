import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { MusicPitchesService } from '../music/services';
import type { ToolsService } from '../tools/services';
import { readBasePitch } from './base-pitch';
import type { BasePitch } from './base-pitch';
import { TEMPERAMENT_NAMES } from './temperament-steps';

/** What the tool shows: a temperament by music's name, from a base pitch. */
export type TemperamentChoice = { name: string; base: BasePitch };

/** The temperament and base pitch of a `set-temperament` block inside the tool block, else equal from C4 (04 §11.4). */
export function readSetupTemperament(
  api: PluginApi,
  toolBlock: BlockId | undefined,
): TemperamentChoice {
  const tools = api.services.get<ToolsService>('tools');
  const setup = tools.listSetup(api.program.read(), toolBlock);
  const slots = setup.find((found) => found.block.name === 'music.set-temperament')?.block.slots;
  const name = slots?.temperament;
  const isKnown = typeof name === 'string' && TEMPERAMENT_NAMES.includes(name);
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  return { name: isKnown ? name : 'equal', base: readBasePitch(slots?.base, pitches) };
}

/** Writes a `set-temperament` block for the choice, in one edit step, so one undo takes it back (05 §4.3). */
export function makeTemperamentBlock(api: PluginApi, choice: TemperamentChoice): void {
  const tools = api.services.get<ToolsService>('tools');
  const block = {
    name: 'music.set-temperament',
    slots: { temperament: choice.name, base: { ...choice.base } },
  };
  api.program.apply(
    tools.addStackStep(api.program.read(), [block], 'temperament.steps.makeTemperament'),
  );
}
