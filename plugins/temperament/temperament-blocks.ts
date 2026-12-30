import { applyAndShow, pluggedBlockId } from '@rbs/plugin-api';
import type { BlockId, NewBlock, PluginApi, Project, ProjectSlotValue } from '@rbs/plugin-api';
import type { MusicKeyService, MusicPitchesService, MusicTuningService } from '../music/services';
import type { ToolsService } from '../tools/services';
import { readBasePitch, semitonesOfBase } from './base-pitch';
import type { BasePitch } from './base-pitch';
import { allTemperaments } from './temperament-names';

// A named temperament is picked by a text block with its name, plugged into the temperament slot.
const TEXT_BLOCK = 'logic.text';

/** What the tool shows: a temperament by music's name, from a base pitch. */
export type TemperamentChoice = { name: string; base: BasePitch };

// The temperament slot's name: picked from the list, or the words of a plugged text block.
function readName(project: Project, value: ProjectSlotValue | undefined): string | undefined {
  const plugged = pluggedBlockId(value);
  if (plugged === undefined) return typeof value === 'string' ? value : undefined;
  const block = project.blocks[plugged];
  const words = block?.slots?.value;
  return block?.name === TEXT_BLOCK && typeof words === 'string' ? words : undefined;
}

/** The temperament and base pitch of a `set-temperament` block inside the tool block, else equal from C4. */
export function readSetupTemperament(
  api: PluginApi,
  toolBlock: BlockId | undefined,
): TemperamentChoice {
  const tools = api.services.get<ToolsService>('tools');
  const project = api.program.read();
  const setup = tools.listSetup(project, toolBlock);
  const slots = setup.find((found) => found.block.name === 'music.set-temperament')?.block.slots;
  const name = readName(project, slots?.temperament);
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const isKnown = name !== undefined && allTemperaments(tuning).includes(name);
  const pitches = api.services.get<MusicPitchesService>('music.pitches');
  return { name: isKnown ? name : 'equal', base: readBasePitch(slots?.base, pitches) };
}

/** Writes a `set-temperament` block for the choice, in one edit step, so one undo takes it back. A named temperament's name goes in a plugged text block. */
export function makeTemperamentBlock(
  api: PluginApi,
  choice: TemperamentChoice,
  toolBlock: BlockId | undefined,
): void {
  const tools = api.services.get<ToolsService>('tools');
  // Spelled for the project's key, as the base pitch list names it: B♭ in F major, not A♯.
  const key = api.services.get<MusicKeyService>('music.key');
  const base = key.spellInProjectKey(semitonesOfBase(choice.base));
  const tuning = api.services.get<MusicTuningService>('music.tuning');
  const isNamed = tuning.namedTemperaments().includes(choice.name);
  const block: NewBlock = isNamed
    ? {
        name: 'music.set-temperament',
        slots: { base },
        plugged: { temperament: { name: TEXT_BLOCK, slots: { value: choice.name } } },
      }
    : { name: 'music.set-temperament', slots: { temperament: choice.name, base } };
  applyAndShow(
    api,
    tools.addStackStep(api.program.read(), [block], 'temperament.steps.makeTemperament', toolBlock),
  );
}
