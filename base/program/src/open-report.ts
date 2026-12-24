import { mouthsOf, pluginOfName } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock, ProjectSlotValue } from '@rbs/plugin-api';
import { sortedBlocks } from './block-order';
import { makeDefinitionFinder } from './placeholders';
import type { DefinitionFinder } from './placeholders';
import type { ProgramSetup } from './program-setup';

// One thing the open check found. The App turns each kind into plain words from its text files.
export type OpenProblem =
  | { kind: 'badField'; field: string }
  | { kind: 'badBlock'; block: BlockId }
  | { kind: 'brokenLink'; block: BlockId }
  | { kind: 'twoParents'; block: BlockId }
  | { kind: 'loop'; block: BlockId }
  | { kind: 'tooDeep'; block: BlockId }
  | { kind: 'noParent'; block: BlockId }
  | { kind: 'startNotAtTop'; block: BlockId }
  | { kind: 'startOrEndWithNext'; block: BlockId }
  | { kind: 'wrongPlace'; block: BlockId }
  | { kind: 'stackWithoutPosition'; block: BlockId }
  | { kind: 'badSlotValue'; block: BlockId; slot: string; oldValue: ProjectSlotValue }
  | { kind: 'missingPlugin'; block: BlockId; plugin: string }
  | { kind: 'unknownBlock'; block: BlockId; name: string }
  | { kind: 'unknownMouth'; block: BlockId; mouth: string }
  | { kind: 'newerPlugin'; plugin: string }
  | { kind: 'upgradeFailed'; plugin: string }
  | { kind: 'missingAsset'; name: string };

function findPlaceholderProblem(
  [id, block]: [BlockId, ProjectBlock],
  setup: ProgramSetup,
  findDefinition: DefinitionFinder,
): OpenProblem | undefined {
  if (findDefinition(block) !== undefined) return undefined;

  const plugin = pluginOfName(block.name);
  if (!setup.plugins.some((installed) => installed.name === plugin)) {
    return { kind: 'missingPlugin', block: id, plugin };
  }
  const definition = setup.findBlock(block.name);
  if (definition === undefined) return { kind: 'unknownBlock', block: id, name: block.name };

  const mouths = mouthsOf(definition);
  const unknownMouth = Object.keys(block.inside ?? {}).find((mouth) => !mouths.includes(mouth));
  // No mouth problem means the plugin's upgrade failed, which is already reported once.
  return unknownMouth === undefined
    ? undefined
    : { kind: 'unknownMouth', block: id, mouth: unknownMouth };
}

// Lists every placeholder and why it is one.
export function findPlaceholderProblems(project: Project, setup: ProgramSetup): OpenProblem[] {
  const findDefinition = makeDefinitionFinder(project, setup);
  return sortedBlocks(project).flatMap((entry) => {
    const problem = findPlaceholderProblem(entry, setup, findDefinition);
    return problem === undefined ? [] : [problem];
  });
}
