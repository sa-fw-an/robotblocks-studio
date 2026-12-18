import { pluggedBlockId } from '@rbs/plugin-api';
import type { Change, Project } from '@rbs/plugin-api';
import { TEMPERAMENT_SETTING } from './settings';

const SET_TEMPERAMENT = 'music.set-temperament';
const TEXT_BLOCK = 'logic.text';
const TEMPERAMENT_SLOT = 'temperament';

// A set-temperament names a named temperament with a text block plugged into its temperament slot.
function namingChange(project: Project, setter: string, name: string, newName: string) {
  const plugged = pluggedBlockId(project.blocks[setter]?.slots?.[TEMPERAMENT_SLOT]);
  if (plugged === undefined) return [];
  const block = project.blocks[plugged];
  if (block?.name !== TEXT_BLOCK || block.slots?.value !== name) return [];
  const change: Change = {
    kind: 'setSlot',
    id: plugged,
    slot: 'value',
    before: name,
    after: newName,
  };
  return [change];
}

/** The changes that make each `set-temperament` block, and the temperament setting, that name a temperament name it by its new name. */
export function renamedUses(project: Project, name: string, newName: string): Change[] {
  const changes: Change[] = [];
  for (const [id, block] of Object.entries(project.blocks)) {
    if (block.name === SET_TEMPERAMENT) changes.push(...namingChange(project, id, name, newName));
  }
  const setting = TEMPERAMENT_SETTING.name;
  if (project.settings.music?.[setting] === name) {
    changes.push({
      kind: 'setSetting',
      plugin: 'music',
      setting,
      before: name,
      after: newName,
    });
  }
  return changes;
}
