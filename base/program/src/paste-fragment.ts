import { isList } from '@rbs/plugin-api';
import type {
  Change,
  EditStep,
  IncomingWay,
  Position,
  Project,
  ProjectAsset,
  ProjectBlock,
  ProjectSlotValue,
} from '@rbs/plugin-api';
import { adjustIncoming } from './adjust-incoming';
import { sortedBlocks } from './block-order';
import { assetIdOf, FRAGMENT_MARKER } from './copy-blocks';
import { pluggedBlockId } from './links';
import { openProjectFile } from './open-project-file';
import type { OpenProblem } from './open-report';
import type { ProgramSetup } from './program-setup';
import { isFields } from './project-shape';
import { ProjectFileError } from './read-project-file';

// The most blocks a project may hold (05 §12, not final). The editor's 1,000 and 5,000 are speed goals, not limits.
const MAX_PROJECT_BLOCKS = 50_000;

/** What a paste needs from the App: where it goes, new ids, and which asset bytes this browser has (05 §10). */
export type PasteSetup = {
  label: string;
  at: Position;
  makeId: () => string;
  storedAssetHashes: ReadonlySet<string>;
};

/** The one edit step a paste makes, and what the open check found in the fragment. */
export type Paste = { step: EditStep; problems: OpenProblem[] };

// Old id → new id. Blocks and assets have their own maps: a block and an asset may share an id.
type IdMaps = { blocks: Map<string, string>; assets: Map<string, string> };

function isFragment(text: string): boolean {
  try {
    const data: unknown = JSON.parse(text);
    return isFields(data) && data[FRAGMENT_MARKER] === 1;
  } catch {
    return false;
  }
}

// Ids only mean something inside one project, so every pasted id is new (05 §10).
function newIdFor(taken: Set<string>, makeId: () => string): string {
  let id = makeId();
  while (taken.has(id)) id = makeId();
  taken.add(id);
  return id;
}

function remapValue(value: ProjectSlotValue, ids: IdMaps): ProjectSlotValue {
  if (isList(value)) return value.map((item) => remapValue(item, ids));
  const plugged = pluggedBlockId(value);
  if (plugged !== undefined) return { block: ids.blocks.get(plugged) ?? plugged };
  const asset = assetIdOf(value);
  if (asset !== undefined) return { asset: ids.assets.get(asset) ?? asset };
  return value;
}

function remapBlock(block: ProjectBlock, ids: IdMaps): ProjectBlock {
  const copy = structuredClone(block);
  if (copy.next !== undefined) copy.next = ids.blocks.get(copy.next) ?? copy.next;
  for (const [mouth, child] of Object.entries(copy.inside ?? {})) {
    if (copy.inside !== undefined) copy.inside[mouth] = ids.blocks.get(child) ?? child;
  }
  for (const [slot, value] of Object.entries(copy.slots ?? {})) {
    if (copy.slots !== undefined) copy.slots[slot] = remapValue(value, ids);
  }
  return copy;
}

function fileFor(asset: ProjectAsset, id: string): string {
  const dot = asset.file.lastIndexOf('.');
  return `assets/${id}${dot === -1 ? '' : asset.file.slice(dot)}`;
}

// Same hash: reuse it. Bytes in this browser: add it. Neither: the blocks show "missing file" (05 §10).
function pasteAssets(fragment: Project, target: Project, setup: PasteSetup, ids: IdMaps) {
  const taken = new Set(target.assets.map((asset) => asset.id));
  const changes: Change[] = [];
  const problems: OpenProblem[] = [];
  for (const asset of fragment.assets) {
    const same = target.assets.find((candidate) => candidate.hash === asset.hash);
    const id = same?.id ?? newIdFor(taken, setup.makeId);
    ids.assets.set(asset.id, id);
    if (same !== undefined) continue;
    if (setup.storedAssetHashes.has(asset.hash)) {
      changes.push({ kind: 'addAsset', asset: { ...asset, id, file: fileFor(asset, id) } });
    } else {
      problems.push({ kind: 'missingAsset', name: asset.name });
    }
  }
  return { changes, problems };
}

function pasteBlocks(fragment: Project, target: Project, setup: PasteSetup, ids: IdMaps): Change[] {
  const taken = new Set(Object.keys(target.blocks));
  const entries = sortedBlocks(fragment);
  for (const [id] of entries) ids.blocks.set(id, newIdFor(taken, setup.makeId));
  return entries.map(([id, block]) => ({
    kind: 'addBlock',
    id: ids.blocks.get(id) ?? id,
    block: remapBlock(block, ids),
  }));
}

// Every stack moves by `shift`, so the stacks keep their places around each other.
function pasteStacks(added: Project, target: Project, shift: Position, ids: IdMaps): Change[] {
  return added.stacks.map((stack, index) => ({
    kind: 'addStack',
    index: target.stacks.length + index,
    stack: {
      top: ids.blocks.get(stack.top) ?? stack.top,
      x: stack.x + shift.x,
      y: stack.y + shift.y,
    },
  }));
}

/** How the incoming blocks join: the point `from` lands at `at`, and the plugins hear which way they come (05 §10). */
export type Join = { from: Position; way: IncomingWay; setup: ProgramSetup };

// Refused as a whole, so nothing changes (05 §13).
function checkBlockLimit(incoming: Project, target: Project): void {
  const total = Object.keys(target.blocks).length + Object.keys(incoming.blocks).length;
  if (total > MAX_PROJECT_BLOCKS) throw new ProjectFileError('tooManyBlocks');
}

/** One edit step adding an opened project's files, blocks and stacks with new ids, after the plugins adjust them. Paste and merge share it. Throws `tooManyBlocks` if the project would go over its block limit. */
export function addProjectStep(
  opened: { project: Project; problems: OpenProblem[] },
  target: Project,
  paste: PasteSetup,
  join: Join,
): Paste {
  checkBlockLimit(opened.project, target);
  const ids: IdMaps = { blocks: new Map(), assets: new Map() };
  // File ids come first, so plugins can follow them in what they keep about a file.
  const assets = pasteAssets(opened.project, target, paste, ids);
  const adjusted = adjustIncoming(opened.project, target, { ...join, assetIds: ids.assets });
  const blockChanges = pasteBlocks(adjusted.incoming, target, paste, ids);
  const shift = { x: paste.at.x - join.from.x, y: paste.at.y - join.from.y };
  const stackChanges = pasteStacks(adjusted.incoming, target, shift, ids);
  const step: EditStep = {
    label: paste.label,
    source: 'user',
    changes: [...adjusted.changes, ...assets.changes, ...blockChanges, ...stackChanges],
    focus: adjusted.incoming.stacks.map((stack) => ids.blocks.get(stack.top) ?? stack.top),
  };
  return { step, problems: [...opened.problems, ...assets.problems] };
}

/** Turns fragment text into one edit step adding its blocks as new stacks, after the same open check as a file (05 §10). Undefined if it isn't a fragment. */
export function pasteFragment(
  text: string,
  target: Project,
  setup: ProgramSetup,
  paste: PasteSetup,
): Paste | undefined {
  if (!isFragment(text)) return undefined;
  const opened = openProjectFile(text, setup);
  // The first stack lands where the user pasted.
  const first = opened.project.stacks[0] ?? { x: 0, y: 0 };
  return addProjectStep(opened, target, paste, {
    from: { x: first.x, y: first.y },
    way: 'paste',
    setup,
  });
}
