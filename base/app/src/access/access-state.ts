import type { BlockId, Project } from '@rbs/plugin-api';
import { createStore } from 'zustand/vanilla';
import type { StoreApi } from 'zustand/vanilla';
import type { EditorViewStore } from '../editor-view';
import type { FindSlotType } from '../editor/value-fit';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import type { Spot } from '../spots';
import type { Announcer } from './announcer';
import { mapPlaces } from './block-places';
import { sortStacks } from '../editor/project-places';
import type { BlockPlace } from './block-places';
import type { BlockTree } from './block-tree';
import type { LookUp, Reading } from './block-words';
import type { EditorActions, EditRules, Moving } from './edit-rules';

/** Everything the keyboard layer is given by the join (see `AccessProvider`). */
export type AccessParts = {
  source: ProjectSource;
  view: EditorViewStore;
  findText: FindText;
  lookUp: LookUp;
  findSlotType: FindSlotType;
  rules: EditRules;
  actions: EditorActions;
  announcer: Announcer;
};

/** Move mode: what is moving, the spots it may drop on, and which spot is chosen now (08 §13.3). */
export type KeyboardMove = { moving: Moving; spots: Spot[]; index: number };

/** Where move mode lives. Memory only, like the rest of the editor view (08 §3). */
export type MoveStore = StoreApi<{ move: KeyboardMove | undefined }>;

/** The parts, plus the project as it is now, worked out once for each new project object. */
export type AccessState = AccessParts & {
  project: Project;
  places: ReadonlyMap<BlockId, BlockPlace>;
  // Each stack's number in reading order, by its top block, worked out once rather than for every stack.
  stackNumbers: ReadonlyMap<BlockId, number>;
  tree: BlockTree;
  reading: Reading;
  moveStore: MoveStore;
};

export function makeMoveStore(): MoveStore {
  return createStore<{ move: KeyboardMove | undefined }>()(() => ({ move: undefined }));
}

/** The parts with the project as it is now: its places, tree and words (see `AccessState`). */
export function makeAccessState(
  parts: AccessParts,
  project: Project,
  moveStore: MoveStore,
): AccessState {
  const findBlock = (fullName: string) => parts.lookUp(fullName)?.definition;
  const places = mapPlaces(project, findBlock);
  const stackNumbers = new Map(
    sortStacks(project.stacks).map((stack, index) => [stack.top, index + 1]),
  );
  return {
    ...parts,
    project,
    places,
    stackNumbers,
    moveStore,
    tree: { project, places, findBlock },
    reading: {
      project,
      findText: parts.findText,
      lookUp: parts.lookUp,
      findSlotType: parts.findSlotType,
    },
  };
}
