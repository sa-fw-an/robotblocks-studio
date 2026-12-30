import { act, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { Highlight } from '@rbs/engine';
import type { BlockId, PlainValue, Project, ProjectAsset, SentMessage } from '@rbs/plugin-api';
import appText from '../text/en.json' with { type: 'json' };
import { listPalettes, makeEditorView, makeFindText } from '../src/index';
import type { EditorViewStore, LanguageFiles } from '../src/index';
import { AccessProvider } from '../src/access/access-provider';
import { makeAnnouncer } from '../src/access/announcer';
import type { Announcer } from '../src/access/announcer';
import { makeBlockEditor, makeEditorState } from '../src/editor/block-editor';
import type { BlockEditor, EditorState } from '../src/editor/block-editor';
import { makePeopleStore } from '../src/editor/people-store';
import { makeFragments } from '../src/editor/fragments';
import { makeKeyboardParts } from '../src/editor/keyboard-parts';
import { PaletteBar } from '../src/editor/palette-bar';
import { Workspace } from '../src/editor/workspace';
import { makeUserSettings } from '../src/storage/user-settings';
import type { UserSettings } from '../src/window/user-settings';
import type { OffPlugin } from '../src/editor/missing-plugin';
import { TOY_TEXT, makeToyWorld } from './editor-test-base';
import type { ToyWorld } from './editor-test-base';
import { makeMemoryDatabase } from './memory-database';

// Text is as wide as 8 px per letter, so sizes are easy to reason about.
const LETTER_WIDTH = 8;
const WORKSPACE_RECT = { x: 0, y: 0, width: 800, height: 600 };
const TRASH_RECT = { x: 900, y: 900, width: 50, height: 50 };

/** Sends run messages to the editor by hand, as the engine would. */
type FakeRun = {
  send: (name: string, data: PlainValue) => void;
  highlights: Highlight[];
  loopedBlock: BlockId | undefined;
};

type PlayedFrom = { block: BlockId; isLooping: boolean };

export type MountedEditor = ToyWorld & {
  editor: BlockEditor;
  userSettings: UserSettings;
  run: FakeRun;
  ranStacks: BlockId[];
  playedFrom: PlayedFrom[];
  announcer: Announcer;
  changeWords: (chosenWords: LanguageFiles) => void;
};

function makeFakeRun(): FakeRun & {
  on: (name: string, listener: (message: SentMessage) => void) => void;
} {
  const listeners: { name: string; listener: (message: SentMessage) => void }[] = [];
  const highlights: Highlight[] = [];
  const run: ReturnType<typeof makeFakeRun> = {
    highlights,
    loopedBlock: undefined,
    on: (name: string, listener: (message: SentMessage) => void) => {
      listeners.push({ name, listener });
    },
    send: (name: string, data: PlainValue) => {
      for (const entry of listeners) if (entry.name === name) entry.listener({ name, data });
    },
  };
  return run;
}

// happy-dom has no layout, so the workspace and the trash button get fixed places on the page.
function placeElements(editor: BlockEditor): void {
  const { workspace, trashButton } = editor.elements;
  if (workspace !== null) workspace.getBoundingClientRect = () => DOMRect.fromRect(WORKSPACE_RECT);
  if (trashButton !== null) trashButton.getBoundingClientRect = () => DOMRect.fromRect(TRASH_RECT);
}

// Every project file reads as a few bytes, so a picture's file slot always has a thumbnail to show.
function readToyAsset(asset: ProjectAsset): Promise<Uint8Array> {
  return Promise.resolve(new TextEncoder().encode(asset.hash));
}

type ToyEditorParts = {
  offPlugins: Partial<Record<string, OffPlugin>>;
  world: ToyWorld;
  state: EditorState;
  view: EditorViewStore;
  ranStacks: BlockId[];
  playedFrom: PlayedFrom[];
  userSettings: UserSettings;
};

function makeToyEditor(parts: ToyEditorParts, chosenWords: LanguageFiles): BlockEditor {
  const { world, ranStacks } = parts;
  const findText = makeFindText(chosenWords, { ...TOY_TEXT, ...appText });
  const editorParts = {
    source: world.source,
    registry: world.kernel.registry,
    apiFor: (plugin: string) => world.kernel.apiFor(plugin),
    findText,
    palettes: listPalettes(world.kernel, findText, () => true),
    findOffPlugin: (plugin: string) => parts.offPlugins[plugin],
    view: parts.view,
    measureText: (text: string) => text.length * LETTER_WIDTH,
    runStack: (top: BlockId) => ranStacks.push(top),
    playFrom: (block: BlockId, isLooping: boolean) => parts.playedFrom.push({ block, isLooping }),
    fragments: makeFragments({
      setup: world.setup,
      readProject: () => world.source.read(),
      storedAssetHashes: () => Promise.resolve(new Set()),
      reportProblems: () => undefined,
    }),
    userSettings: parts.userSettings,
    readAsset: readToyAsset,
  };
  return makeBlockEditor(editorParts, parts.state);
}

/** Puts the stage window over the workspace, as big and where the area says. The test removes it. */
export function addStageWindow(area: { x: number; y: number; width: number; height: number }) {
  const stage = document.createElement('section');
  stage.id = 'rbs-stage';
  stage.setAttribute('data-covers-blocks', '');
  stage.getBoundingClientRect = () => DOMRect.fromRect(area);
  document.body.append(stage);
  return stage;
}

/** User settings kept in memory, as the window keeps them between saves. */
export function makeMemorySettings(): UserSettings {
  let values: Record<string, PlainValue> = {};
  const listeners = new Set<() => void>();
  return {
    read: () => values,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    change(name, value) {
      values = { ...values, [name]: value };
      for (const listener of listeners) listener();
      return Promise.resolve();
    },
  };
}

function drawEditor(
  editor: BlockEditor,
  announcer: Announcer,
  userSettings: UserSettings,
): ReactNode {
  return (
    <AccessProvider parts={makeKeyboardParts(editor, announcer)}>
      <PaletteBar editor={editor} userSettings={userSettings} />
      <Workspace editor={editor} />
    </AccessProvider>
  );
}

/** Mounts the workspace and the palette bar on a project, with the toy plugin and a fake run. Words come from `chosenWords`, then English. `offPlugins` are the ones the app has but that are off. */
export async function mountEditor(
  project: Project,
  chosenWords: LanguageFiles = {},
  offPlugins: Partial<Record<string, OffPlugin>> = {},
): Promise<MountedEditor> {
  const world = await makeToyWorld(project);
  const run = makeFakeRun();
  const userSettings = makeMemorySettings();
  const parts: ToyEditorParts = {
    ...{ world, offPlugins },
    state: makeEditorState({
      people: makePeopleStore(),
      messages: run,
      takeDueHighlights: () => run.highlights.splice(0),
      loopedBlock: () => run.loopedBlock,
      source: world.source,
      viewStates: makeUserSettings(makeMemoryDatabase()),
    }),
    view: makeEditorView(),
    ranStacks: [],
    playedFrom: [],
    userSettings,
  };
  const announcer = makeAnnouncer();
  const editor = makeToyEditor(parts, chosenWords);
  const { rerender } = render(drawEditor(editor, announcer, userSettings));
  placeElements(editor);
  const mounted: MountedEditor = {
    ...world,
    editor,
    userSettings,
    run,
    ranStacks: parts.ranStacks,
    playedFrom: parts.playedFrom,
    announcer,
    // As the app does when the language changes: a new editor with new words, on the same state.
    changeWords(newWords) {
      mounted.editor = makeToyEditor(parts, newWords);
      rerender(drawEditor(mounted.editor, announcer, userSettings));
      placeElements(mounted.editor);
    },
  };
  return mounted;
}

/** A block's spoken name starts with its label and values, like "repeat 4", then says its shape and place. */
export function blockNameOf(item: HTMLElement): string {
  return item.getAttribute('aria-label')?.split(',')[0] ?? '';
}

/** What a screen reader says after an element's name: the words of the parts its `aria-describedby` names. */
export function descriptionOf(element: HTMLElement): string {
  const ids = element.getAttribute('aria-describedby')?.split(' ') ?? [];
  return ids
    .map((id) => {
      const part = document.getElementById(id);
      return part?.getAttribute('aria-label') ?? part?.textContent ?? '';
    })
    .join(' ');
}

/** The drawn workspace block whose spoken name starts with these words, like "repeat 4". */
export function findBlock(name: string): HTMLElement {
  const items = within(screen.getByRole('tree', { name: /^Blocks/ })).getAllByRole('treeitem');
  const found = items.find((item) => blockNameOf(item) === name);
  if (found === undefined) throw new Error(`No block is named ${name}`);
  return found;
}

/** Messages, project changes and announcements arrive a moment after what caused them. This waits for them. */
export async function settle(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}
