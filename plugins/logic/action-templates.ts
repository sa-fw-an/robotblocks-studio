import { nameKey } from '@rbs/plugin-api';
import type { BlockId, Project, ProjectBlock, TemplateBlock } from '@rbs/plugin-api';
import { ACTION_NAME_SLOT } from './actions';

// Whether a `return` sits anywhere in these blocks, so the action gives back a value.
function holdsReturn(project: Project, top: BlockId | undefined): boolean {
  let block = project.blocks[top ?? ''];
  while (block !== undefined) {
    if (block.name === 'logic.return') return true;
    const mouths = Object.values(block.inside ?? {});
    if (mouths.some((mouth) => holdsReturn(project, mouth))) return true;
    block = project.blocks[block.next ?? ''];
  }
  return false;
}

// The name an action goes by, or undefined for another block or a name plugged in or left empty.
function actionName(block: ProjectBlock | undefined): string | undefined {
  if (block?.name !== 'logic.action') return undefined;
  const name = block.slots?.name ?? ACTION_NAME_SLOT.default;
  return typeof name === 'string' && nameKey(name) !== '' ? name : undefined;
}

/** A ready `do` for each action in the project, by name, and a ready `calc` for each one that gives back a value. */
export function listActionTemplates(project: Project): TemplateBlock[] {
  // The palette's plain `do` and `calc` already carry the default name.
  const seen = new Set([nameKey(ACTION_NAME_SLOT.default)]);
  return project.stacks.flatMap(({ top }) => {
    const action = project.blocks[top];
    const name = actionName(action);
    if (name === undefined || seen.has(nameKey(name))) return [];
    seen.add(nameKey(name));
    const call = { name: 'logic.do', slots: { name } };
    if (!holdsReturn(project, action?.inside?.do)) return [call];
    return [call, { name: 'logic.calc', slots: { name } }];
  });
}
