import { mouthsOf } from '@rbs/plugin-api';
import type {
  BlockDefinition,
  BlockId,
  Change,
  LinkPlace,
  Project,
  ProjectBlock,
  ProjectSlotValue,
} from '@rbs/plugin-api';
import { writeMouth } from './links';
import { findDefinition } from './placeholders';
import type { ProgramSetup } from './program-setup';
import { fitsBlockSlot } from './repair-slots';
import { isSameValue } from './same-value';
import { withoutField } from './without-field';

type ChangeOf<Kind extends Change['kind']> = Extract<Change, { kind: Kind }>;

function getBlock(project: Project, id: BlockId): ProjectBlock {
  const block = project.blocks[id];
  if (block === undefined) throw new Error(`Block ${id} doesn't exist`);
  return block;
}

// The block is shared with the project before the step, so a change works on its own copy.
function getBlockToChange(project: Project, id: BlockId): ProjectBlock {
  const block = structuredClone(getBlock(project, id));
  project.blocks[id] = block;
  return block;
}

// Each change checks that the project still holds its `before`, so its reverse is always right.
function checkBefore(isSame: boolean, what: string): void {
  if (!isSame) throw new Error(`${what} doesn't match the project`);
}

// Uses the check opening a project makes, so a saved value is never reset on the next open.
function checkSlotValue(
  id: BlockId,
  definition: BlockDefinition,
  slotName: string,
  value: ProjectSlotValue,
): void {
  const slot = definition.slots?.[slotName];
  if (slot === undefined) throw new Error(`Block ${id} has no slot called ${slotName}`);
  if (!fitsBlockSlot(definition, slot, value)) {
    throw new Error(`Slot ${slotName} of block ${id} can't hold ${JSON.stringify(value)}`);
  }
}

// Only the slots the block knows: one it doesn't know is kept, as opening a project keeps it.
function checkNewBlockSlots(id: BlockId, block: ProjectBlock, definition: BlockDefinition): void {
  for (const [slotName, value] of Object.entries(block.slots ?? {})) {
    if (definition.slots?.[slotName] !== undefined) checkSlotValue(id, definition, slotName, value);
  }
}

function addBlock(project: Project, change: ChangeOf<'addBlock'>, setup: ProgramSetup): void {
  if (project.blocks[change.id] !== undefined) throw new Error(`Block ${change.id} already exists`);
  const definition = findDefinition(project, change.block, setup);
  if (definition !== undefined) checkNewBlockSlots(change.id, change.block, definition);
  project.blocks[change.id] = structuredClone(change.block);
}

function removeBlock(project: Project, change: ChangeOf<'removeBlock'>): void {
  checkBefore(isSameValue(getBlock(project, change.id), change.block), `Block ${change.id}`);
  // Taken out in place: a copy of the list for each block would make a big delete slow.
  Reflect.deleteProperty(project.blocks, change.id);
}

function readLink(block: ProjectBlock, place: LinkPlace): BlockId | undefined {
  return place.kind === 'next' ? block.next : block.inside?.[place.mouth];
}

function setLink(project: Project, change: ChangeOf<'setLink'>, setup: ProgramSetup): void {
  const parent = getBlockToChange(project, change.parent);
  checkBefore(readLink(parent, change.place) === change.before, `The link on ${change.parent}`);
  if (change.place.kind === 'next') {
    if (change.after === undefined) delete parent.next;
    else parent.next = change.after;
    return;
  }
  const definition = findDefinition(project, parent, setup);
  if (definition !== undefined && !mouthsOf(definition).includes(change.place.mouth)) {
    throw new Error(`Block ${change.parent} has no mouth called ${change.place.mouth}`);
  }
  writeMouth(parent, change.place.mouth, change.after);
}

function setSlot(project: Project, change: ChangeOf<'setSlot'>, setup: ProgramSetup): void {
  const block = getBlockToChange(project, change.id);
  const definition = findDefinition(project, block, setup);
  // Taking a value away needs no check: the slot then shows its default.
  if (definition !== undefined && change.after !== undefined) {
    checkSlotValue(change.id, definition, change.slot, change.after);
  }
  checkBefore(isSameValue(block.slots?.[change.slot], change.before), `Slot ${change.slot}`);
  if (change.after !== undefined) {
    block.slots = { ...block.slots, [change.slot]: structuredClone(change.after) };
    return;
  }
  // No value left: the slot goes, and so do the block's slots when none are left, as a saved block has.
  const slots = withoutField(block.slots ?? {}, change.slot);
  if (Object.keys(slots).length > 0) block.slots = slots;
  else delete block.slots;
}

// Only a block with a mouth folds: there is nothing to hide on any other.
function setCollapsed(
  project: Project,
  change: ChangeOf<'setCollapsed'>,
  setup: ProgramSetup,
): void {
  const block = getBlockToChange(project, change.id);
  checkBefore((block.collapsed === true) === change.before, `Block ${change.id}'s folding`);
  const definition = findDefinition(project, block, setup);
  if (change.after && definition !== undefined && mouthsOf(definition).length === 0) {
    throw new Error(`Block ${change.id} has no mouth to fold`);
  }
  if (change.after) block.collapsed = true;
  else delete block.collapsed;
}

function addStack(project: Project, change: ChangeOf<'addStack'>): void {
  if (change.index < 0 || change.index > project.stacks.length) {
    throw new Error(`There is no stack place ${change.index}`);
  }
  project.stacks.splice(change.index, 0, { ...change.stack });
}

function removeStack(project: Project, change: ChangeOf<'removeStack'>): void {
  checkBefore(isSameValue(project.stacks[change.index], change.stack), `Stack ${change.index}`);
  project.stacks.splice(change.index, 1);
}

function moveStack(project: Project, change: ChangeOf<'moveStack'>): void {
  const index = project.stacks.findIndex((candidate) => candidate.top === change.top);
  const stack = project.stacks[index];
  if (stack === undefined) throw new Error(`No stack starts with block ${change.top}`);
  checkBefore(stack.x === change.before.x && stack.y === change.before.y, `Stack ${change.top}`);
  project.stacks[index] = { ...stack, x: change.after.x, y: change.after.y };
}

function setPluginData(project: Project, change: ChangeOf<'setPluginData'>): void {
  const current = project.pluginData[change.plugin];
  checkBefore(isSameValue(current, change.before), `Plugin data of ${change.plugin}`);
  if (change.after === undefined) {
    project.pluginData = withoutField(project.pluginData, change.plugin);
  } else {
    project.pluginData[change.plugin] = structuredClone(change.after);
  }
}

function setSetting(project: Project, change: ChangeOf<'setSetting'>): void {
  const owned = project.settings[change.plugin] ?? {};
  checkBefore(isSameValue(owned[change.setting], change.before), `Setting ${change.setting}`);
  const changed =
    change.after === undefined
      ? withoutField(owned, change.setting)
      : { ...owned, [change.setting]: structuredClone(change.after) };
  project.settings =
    Object.keys(changed).length === 0
      ? withoutField(project.settings, change.plugin)
      : { ...project.settings, [change.plugin]: changed };
}

function addAsset(project: Project, change: ChangeOf<'addAsset'>): void {
  if (project.assets.some((asset) => asset.id === change.asset.id)) {
    throw new Error(`Asset ${change.asset.id} already exists`);
  }
  project.assets.push({ ...change.asset });
}

function removeAsset(project: Project, change: ChangeOf<'removeAsset'>): void {
  const index = project.assets.findIndex((asset) => asset.id === change.asset.id);
  checkBefore(
    index !== -1 && isSameValue(project.assets[index], change.asset),
    `Asset ${change.asset.id}`,
  );
  project.assets.splice(index, 1);
}

function applyStackChange(project: Project, change: Change): void {
  switch (change.kind) {
    case 'addStack':
      addStack(project, change);
      break;
    case 'removeStack':
      removeStack(project, change);
      break;
    case 'moveStack':
      moveStack(project, change);
      break;
    default:
      // Edit steps come from plugins, so a change the types rule out can still arrive.
      throw new Error(`There is no kind of change like ${JSON.stringify(change)}`);
  }
}

// Changes the project in place. Only call it on the copy `applyStep` makes: it throws the copy away on error.
export function applyChange(project: Project, change: Change, setup: ProgramSetup): void {
  switch (change.kind) {
    case 'addBlock':
      addBlock(project, change, setup);
      break;
    case 'removeBlock':
      removeBlock(project, change);
      break;
    case 'setLink':
      setLink(project, change, setup);
      break;
    case 'setSlot':
      setSlot(project, change, setup);
      break;
    case 'setCollapsed':
      setCollapsed(project, change, setup);
      break;
    case 'setPluginData':
      setPluginData(project, change);
      break;
    case 'setSetting':
      setSetting(project, change);
      break;
    case 'addAsset':
      addAsset(project, change);
      break;
    case 'removeAsset':
      removeAsset(project, change);
      break;
    default:
      applyStackChange(project, change);
  }
}
