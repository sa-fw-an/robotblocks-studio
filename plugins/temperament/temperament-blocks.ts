import type { BlockId, PluginApi } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService, MusicTuningService } from '../music/services';
import type { ToolsService } from '../tools/services';
import { readBasePitch, semitonesOfBase } from './base-pitch';
import type { BasePitch } from './base-pitch';

/** What the tool shows: a temperament by music's name, from a base pitch. */
export type TemperamentChoice = { name: string; base: BasePitch };

/** The temperament and base pitch of a `set-temperament` block inside the tool block, else equal from C4. */
export function readSetupTemperament(
  api: PluginApi,
  toolBlock: BlockId | undefined,
): TemperamentChoice {
  const tools = api.services.get<ToolsService>('tools');
  const setup = tools.listSetup(api.program.read(), toolBlock);
  const slots = setup.find((found) => found.block.name === 'music.set-temperament')?.block.slots;
  const name = slots?.temperament;
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const isKnown = typeof name === 'string' && tuning.temperamentNames().includes(name);
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  return { name: isKnown ? name : 'equal', base: readBasePitch(slots?.base, pitches) };
}

/** Writes a `set-temperament` block for the choice, in one edit step, so one undo takes it back. */
export function makeTemperamentBlock(
  api: PluginApi,
  choice: TemperamentChoice,
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  // Spelled for the project's key, as the base pitch list names it: B♭ in F major, not A♯.
  const key = api.services.get<MusicKeyService>('music.key');
  const block = {
    name: 'music.set-temperament',
    slots: { temperament: choice.name, base: key.spellInProjectKey(semitonesOfBase(choice.base)) },
  };
  api.program.apply(
    tools.addStackStep(api.program.read(), [block], 'temperament.steps.makeTemperament', toolBlock),
  );
}
