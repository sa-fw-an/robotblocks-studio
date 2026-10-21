import type { Highlight } from '@rbs/engine';
import type { Kernel, Registry } from '@rbs/kernel';
import type { BlockId, PluginApi, Project } from '@rbs/plugin-api';
import { lookUpBlock } from '../block-looks';
import type { BlockLook } from '../block-looks';
import type { EditorViewStore } from '../editor-view';
import type { FindText } from '../find-text';
import type { PaletteGroup } from '../palette-list';
import type { ProjectSource } from '../project-source';
import { layoutStack } from './block-layout';
import type { Fragments } from './fragments';
import type { MeasureText, StackLayout } from './layout-types';
import type { MovingBlocks } from './moving-blocks';
import { makeRunFeedback } from './run-feedback';
import type { RunFeedbackSource } from './run-feedback';
import { makeTrash } from './trash';
import type { Trash } from './trash';
import { makeWorkspaceView } from './workspace-view';
import type { WorkspaceViewStore } from './workspace-view';

/** What the block editor needs from the rest of the App (08 §17). The join makes these once. */
export type BlockEditorParts = {
  source: ProjectSource;
  registry: Registry;
  /** The api of a plugin that is on, for its pickers (08 §11.1). */
  apiFor: (plugin: string) => PluginApi;
  findText: FindText;
  palettes: PaletteGroup[];
  view: EditorViewStore;
  measureText: MeasureText;
  /** Runs one stack, as a tap on it does (08 §6.1). */
  runStack: (top: BlockId) => void;
  messages: Pick<Kernel['messages'], 'on'>;
  takeDueHighlights: () => Highlight[];
  fragments: Fragments;
};

// The page elements the drag needs to hit-test. The components fill these in when they mount.
type EditorElements = {
  workspace: HTMLElement | null;
  palette: HTMLElement | null;
  trashButton: HTMLElement | null;
};

/** One block editor: its parts, its view state, its trash and its run feedback. Mount it with `Workspace` and `PaletteBar`. */
export type BlockEditor = BlockEditorParts & {
  findLook: (fullName: string) => BlockLook | undefined;
  layoutsFor: (project: Project) => StackLayout[];
  layoutMoving: (project: Project, moving: MovingBlocks) => StackLayout;
  workspace: WorkspaceViewStore;
  trash: Trash;
  feedback: RunFeedbackSource;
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

/** Makes the block editor the join mounts. It listens to the project and the run for as long as the app lives. */
export function makeBlockEditor(parts: BlockEditorParts): BlockEditor {
  const findLook = makeLookFinder(parts.registry, parts.findText);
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
    ...parts,
    findLook,
    layoutsFor(project) {
      if (project === lastProject) return lastLayouts;
      lastProject = project;
      lastLayouts = project.stacks.map((stack) => layoutStack({ ...layoutParts, project }, stack));
      return lastLayouts;
    },
    layoutMoving(project, moving) {
      const blocks = moving.kind === 'new' ? moving.blocks : { ...project.blocks };
      const top = moving.kind === 'new' ? moving.top : moving.block;
      const topBlock = blocks[top];
      if (moving.kind === 'existing' && moving.justThis && topBlock !== undefined) {
        blocks[top] = { ...topBlock, next: undefined };
      }
      return layoutStack({ ...layoutParts, project: { ...project, blocks } }, { top, x: 0, y: 0 });
    },
    workspace: makeWorkspaceView(),
    trash: makeTrash(parts.source),
    feedback: makeRunFeedback(parts),
    elements: { workspace: null, palette: null, trashButton: null },
  };
}
