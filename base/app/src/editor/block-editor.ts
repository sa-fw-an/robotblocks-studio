import type { Registry } from '@rbs/kernel';
import type { AssetsApi, BlockId, PluginApi, Project } from '@rbs/plugin-api';
import { lookUpBlock } from '../block-looks';
import type { BlockLook } from '../block-looks';
import type { EditorViewStore } from '../editor-view';
import type { FindText } from '../find-text';
import type { PaletteGroup } from '../palette-list';
import type { ProjectSource } from '../project-source';
import type { UserSettings } from '../window/user-settings';
import { layoutStack } from './block-layout';
import { makePieceCache, turnPieceCache } from './block-pieces';
import type { Fragments } from './fragments';
import type { MeasureText, StackLayout } from './layout-types';
import type { OffPlugin } from './missing-plugin';
import type { MovingBlocks } from './moving-blocks';
import type { PeopleStore } from './people-store';
import { makeRunFeedback } from './run-feedback';
import { makeThumbnails } from './thumbnails';
import type { Thumbnails } from './thumbnails';
import type { RunFeedbackParts, RunFeedbackSource } from './run-feedback';
import { makeTrash } from './trash';
import type { Trash } from './trash';
import type { ViewStates } from './trash-keeping';
import { makeWorkspaceView } from './workspace-view';
import type { WorkspaceViewStore } from './workspace-view';

/** The editor's parts that outlive a change of language: pan and zoom, the trash, the run feedback and the other people. */
export type EditorState = {
  workspace: WorkspaceViewStore;
  trash: Trash;
  feedback: RunFeedbackSource;
  people: PeopleStore;
};

/** What the editor state needs: what run feedback listens to, where each project's trash is kept, and the other people. */
type EditorStateParts = RunFeedbackParts & { viewStates: ViewStates; people: PeopleStore };

/** Makes the editor state. Make it once: it listens to the project and the run for as long as the app lives. */
export function makeEditorState(parts: EditorStateParts): EditorState {
  return {
    workspace: makeWorkspaceView(),
    trash: makeTrash(parts.source, parts.viewStates),
    feedback: makeRunFeedback(parts),
    people: parts.people,
  };
}

/** What the block editor needs from the rest of the App. */
export type BlockEditorParts = {
  source: ProjectSource;
  registry: Registry;
  /** The api of a plugin that is on, for its pickers. */
  apiFor: (plugin: string) => PluginApi;
  findText: FindText;
  palettes: PaletteGroup[];
  /** A plugin the app has but that is off. Undefined for one that is on, or that the app doesn't have. */
  findOffPlugin: (plugin: string) => OffPlugin | undefined;
  view: EditorViewStore;
  measureText: MeasureText;
  /** Runs one stack, as a tap on it does. */
  runStack: (top: BlockId) => void;
  /** Plays the project from the moment this block first runs, or loops the block. */
  playFrom: (block: BlockId, isLooping: boolean) => void;
  fragments: Fragments;
  // My Blocks are kept per user, with the other user settings.
  userSettings: UserSettings;
  /** Reads a project file's bytes, for the thumbnail a picture's file slot shows. */
  readAsset: AssetsApi['read'];
};

// The page elements the drag needs to hit-test, and the window's way to show the palettes.
// The components fill these in when they mount.
type EditorElements = {
  workspace: HTMLElement | null;
  palette: HTMLElement | null;
  trashButton: HTMLElement | null;
  // Shows the palette bar, which may be hidden or, on a phone, a closed drawer.
  openPalettes: () => void;
};

/** One block editor: its parts, its state, and its words and layouts. Mount it with `Workspace` and `PaletteBar`. */
export type BlockEditor = BlockEditorParts &
  EditorState & {
    findLook: (fullName: string) => BlockLook | undefined;
    layoutsFor: (project: Project) => StackLayout[];
    layoutMoving: (project: Project, moving: MovingBlocks) => StackLayout;
    thumbnails: Thumbnails;
    elements: EditorElements;
  };

// Each block kind's look is read once, not on every redraw.
function makeLookFinder(registry: Registry, findText: FindText): BlockEditor['findLook'] {
  const looks = new Map<string, BlockLook | undefined>();
  return (fullName) => {
    if (!looks.has(fullName)) looks.set(fullName, lookUpBlock(registry, findText, fullName));
    return looks.get(fullName);
  };
}

type Layouts = Pick<BlockEditor, 'layoutsFor' | 'layoutMoving'>;

// Blocks are kept as pieces between layouts, so an edit re-measures only what changed.
function makeLayouts(parts: BlockEditorParts, findLook: BlockEditor['findLook']): Layouts {
  const pieces = makePieceCache();
  const layoutParts = {
    findLook,
    findSlotType: (name: string) => parts.registry.slotTypes.get(name),
    findText: parts.findText,
    measureText: parts.measureText,
  };
  // Each edit step makes a new project object, so the last layout is kept until the project changes.
  let lastProject: Project | undefined;
  let lastLayouts: StackLayout[] = [];
  return {
    layoutsFor(project) {
      if (project === lastProject) return lastLayouts;
      turnPieceCache(pieces);
      const lastByTop = new Map(lastLayouts.map((layout) => [layout.top, layout]));
      lastProject = project;
      lastLayouts = project.stacks.map((stack) =>
        layoutStack({ ...layoutParts, pieces, project }, stack, lastByTop.get(stack.top)),
      );
      return lastLayouts;
    },
    layoutMoving(project, moving) {
      const blocks = moving.kind === 'new' ? moving.blocks : { ...project.blocks };
      const top = moving.kind === 'new' ? moving.top : moving.block;
      const topBlock = blocks[top];
      if (moving.kind === 'existing' && moving.justThis && topBlock !== undefined) {
        blocks[top] = { ...topBlock, next: undefined };
      }
      // The moving blocks reuse the pieces of the newest layout, but keep nothing for the next one.
      const movingPieces = { last: pieces.next, next: new Map() };
      const movingParts = { ...layoutParts, pieces: movingPieces, project: { ...project, blocks } };
      return layoutStack(movingParts, { top, x: 0, y: 0 }, undefined);
    },
  };
}

/** Makes the block editor the join mounts. It adds no listeners, so a new language can make a new one on the same state. */
export function makeBlockEditor(parts: BlockEditorParts, state: EditorState): BlockEditor {
  const findLook = makeLookFinder(parts.registry, parts.findText);
  return {
    ...parts,
    ...state,
    findLook,
    ...makeLayouts(parts, findLook),
    thumbnails: makeThumbnails(parts.readAsset),
    elements: { workspace: null, palette: null, trashButton: null, openPalettes: () => undefined },
  };
}
