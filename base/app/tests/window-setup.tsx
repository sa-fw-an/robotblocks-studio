import { render } from '@testing-library/react';
import type {
  EditStep,
  FilesApi,
  PieceDefinition,
  PieceProps,
  PieceSpace,
  PlainObject,
  PlainValue,
  PluginContents,
} from '@rbs/plugin-api';
import {
  connectProgram,
  makeFindText,
  makeOpenReport,
  makeToolStore,
  watchInstallOffer,
} from '../src/index';
import type { ExampleProject, FindText, PresetActions, ToolStore } from '../src/index';
import { makeAnnouncer } from '../src/access/announcer';
import { makeNotificationStore } from '../src/notifications/notification-store';
import type { NotificationStore } from '../src/notifications/notification-store';
import { AppWindow } from '../src/window/AppWindow';
import { BASE_ENGLISH, makeLanguageFiles } from '../src/window/language-files';
import { connectRun } from '../src/window/run-source';
import { keepUserSettings } from '../src/window/user-settings';
import { startProjectStorage } from '../src/storage/index';
import { makeBaseStandIns } from '@rbs/kernel';
import type { BaseParts, Kernel } from '@rbs/kernel';
import type { Program } from '@rbs/program';
import { makeMemoryDatabase } from './memory-database';
import { makeProgram, SEA_CONTENTS, startSea } from './test-base';
import { makeFakeEngine, makeFakeMessages, makeFakeStorage } from './window-fakes';

/** The sea plugin's own words, as its text/en.json would hold them. */
export const SEA_WORDS: PlainObject = {
  title: 'Sea',
  map: 'Map',
  depth: { label: 'Depth', help: 'How deep the sea is.' },
  calm: { label: 'Calm' },
  boat: 'Boat',
  harbour: 'Harbour',
  waves: 'Waves',
  tide: 'Tide',
  broken: 'Broken',
  net: 'Net',
  crab: 'Crab',
  keeper: 'Keeper',
  adder: 'Adder',
  count: 'Count',
  rendered: 'Rendered',
  nothing: 'Nothing',
  nothingToSave: 'There is nothing to save.',
};

function Words({ text }: { text: string }) {
  return <span>{text}</span>;
}

function Broken(): never {
  throw new Error('This piece is broken');
}

/** A status item whose view throws while drawing. */
export const BROKEN_PIECE: PieceDefinition = {
  name: 'broken',
  space: 'status.bar',
  order: 500,
  label: 'sea.broken',
  view: Broken,
};

// Each piece shows its name only if it was handed its plugin's api.
function piece(name: string, space: PieceSpace, order: number) {
  return {
    name,
    space,
    order,
    label: `sea.${name}`,
    view: ({ api }: PieceProps) => (
      <Words text={typeof api.program.read === 'function' ? name : ''} />
    ),
  };
}

/** The sea plugin with a piece in every space a plugin may fill, and two settings. */
export const SEA_WITH_PIECES: PluginContents = {
  ...SEA_CONTENTS,
  // The test colours are names, not #RRGGBB, so the window gets none; the theme tests cover colours.
  colors: {},
  pieces: [
    piece('boat', 'toolbar.end', 400),
    piece('harbour', 'toolbar.end', 850),
    piece('waves', 'stage', 10),
    piece('tide', 'status.bar', 400),
  ],
  settings: [
    { name: 'depth', label: 'sea.depth.label', scope: 'project', type: 'number', default: 3 },
    { name: 'calm', label: 'sea.calm.label', scope: 'user', type: 'yes-no', default: false },
  ],
};

/** An edit step that adds a `sea.start` stack, so Play has something to start. */
export function addStart(id: string): EditStep {
  return {
    label: 'Add start',
    source: 'user',
    changes: [
      { kind: 'addBlock', id, block: { name: 'sea.start' } },
      { kind: 'addStack', index: 0, stack: { top: id, x: 0, y: 0 } },
    ],
    focus: [id],
  };
}

type WindowOptions = {
  contents?: PluginContents;
  stored?: Record<string, PlainValue>;
  findText?: FindText;
  wordsLanguage?: string;
  examples?: readonly ExampleProject[];
};

const ENGLISH = makeLanguageFiles(BASE_ENGLISH, { sea: SEA_WORDS });

// The parts that exist only later: the Program once it is made, and the window's way of opening save files.
type LateParts = { program?: Program; openProject?: FilesApi['openProject'] };

// The window's parts: the sea plugin started by the Kernel, a fake engine, and storage in memory.
// Plugins start before the Program exists, so their api reaches it once it is made, as in the app.
function joinedProgram(late: LateParts): BaseParts['program'] {
  const program = (): Program => {
    if (late.program === undefined) throw new Error('The Program is not made yet');
    return late.program;
  };
  return {
    read: () => program().read(),
    apply: (step) => {
      program().apply(step);
    },
    findSlotValues: (slotType) => program().findSlotValues(slotType),
  };
}

// The base parts the sea plugin gets: the Program once it is made, the window's tool store and its notifications.
function makeWindowBase(
  late: LateParts,
  toolStore: ToolStore,
  notifications: NotificationStore,
): BaseParts {
  const standIns = makeBaseStandIns();
  return {
    ...standIns,
    findText: makeFindText(ENGLISH, ENGLISH),
    program: joinedProgram(late),
    tools: { ...standIns.tools, open: toolStore.open, showBlock: toolStore.showBlock },
    notify: notifications.notify,
    files: {
      ...standIns.files,
      openProject: (file) => {
        if (late.openProject === undefined) throw new Error('The window is not drawn yet');
        return late.openProject(file);
      },
    },
  };
}

// The window's one announcer, and the notifications that speak through it.
function makeVoices() {
  const announcer = makeAnnouncer();
  return { announcer, notifications: makeNotificationStore(announcer) };
}

// The run buttons drive a fake engine, which reads the real Program.
function connectFakeRun(kernel: Kernel, program: Program) {
  const messages = makeFakeMessages();
  const fakeEngine = makeFakeEngine(messages);
  const run = connectRun({
    engine: fakeEngine.engine,
    messages,
    readProject: () => program.read(),
    findBlock: (name) => kernel.registry.blocks.get(name),
  });
  return { fakeEngine, run };
}

async function startWindowParts(options: WindowOptions) {
  const late: LateParts = {};
  const toolStore = makeToolStore();
  const voices = makeVoices();
  const base = makeWindowBase(late, toolStore, voices.notifications);
  const kernel = await startSea(options.contents ?? SEA_WITH_PIECES, base);
  const program = makeProgram(kernel);
  late.program = program;
  const project = connectProgram(program, kernel.messages);
  const { fakeEngine, run } = connectFakeRun(kernel, program);
  const fakeStorage = makeFakeStorage(options.stored);
  const userSettings = keepUserSettings(
    fakeStorage.storage,
    await fakeStorage.storage.readUserSettings(),
  );
  const realStorage = startProjectStorage({
    database: makeMemoryDatabase(),
    program,
    source: project,
    channelName: 'window-test',
    appVersion: '0.1.0',
    onOpenElsewhere: () => undefined,
    messages: kernel.messages,
  });
  // The fake keeps the settings and the save state, so tests can read and send them.
  const projectStorage = { ...realStorage, appStorage: fakeStorage.storage };
  return {
    kernel,
    program,
    project,
    run,
    userSettings,
    projectStorage,
    fakeEngine,
    fakeStorage,
    toolStore,
    voices,
    late,
  };
}

type WindowParts = Awaited<ReturnType<typeof startWindowParts>>;

// Teachers' presets as plain text: a file is `preset <name>`, and switching is only noted.
function makeFakePresets(switched: string[]): PresetActions {
  return {
    save: (name) => `preset ${name}`,
    open: (text) => {
      if (!text.startsWith('preset ')) throw new Error('This is not a preset file');
      const name = text.slice('preset '.length);
      return { name, switchTo: () => switched.push(name) };
    },
  };
}

// The editor's spaces are plain words in these tests.
function editorStandIns(shownBlocks: string[]) {
  return {
    saveStatus: <Words text="Saved" />,
    notices: <Words text="notices" />,
    hiddenProblem: (showBlocks: () => void) => (
      <button type="button" onClick={showBlocks}>
        <Words text="Problem in swim — Show me" />
      </button>
    ),
    showBlock: (block: string) => shownBlocks.push(block),
    palettes: <Words text="palettes" />,
    workspace: <Words text="workspace" />,
    blockHelp: () => <Words text="every block's help" />,
    isDragging: false,
  };
}

// Everything the window is handed.
function windowProps(
  parts: WindowParts,
  options: WindowOptions,
  noted: { openedPlugins: string[]; switchedPresets: string[]; shownBlocks: string[] },
) {
  const { kernel, fakeEngine } = parts;
  return {
    ...editorStandIns(noted.shownBlocks),
    kernel,
    messages: kernel.messages,
    engine: fakeEngine.engine,
    run: parts.run,
    project: parts.project,
    userSettings: parts.userSettings,
    findText: options.findText ?? makeFindText(ENGLISH, ENGLISH),
    appVersion: '4.5.6',
    wordsLanguage: options.wordsLanguage ?? 'en',
    languages: { en: 'English' },
    ...parts.voices,
    projectStorage: parts.projectStorage,
    examples: options.examples ?? [],
    openPlugins: () => noted.openedPlugins.push('plugins'),
    toolStore: parts.toolStore,
    blocksPicture: () => '<svg>blocks</svg>',
    playerPage: () => Promise.resolve('<html>player</html>'),
    presets: makeFakePresets(noted.switchedPresets),
    mergeSpot: () => ({ x: 900, y: 40 }),
    installOffer: watchInstallOffer(window),
    keepProjectOpener: (openProject: FilesApi['openProject']) => {
      parts.late.openProject = openProject;
    },
  };
}

/** Starts the sea plugin with the Kernel and draws the whole window around it. */
export async function showWindow(options: WindowOptions = {}) {
  const parts = await startWindowParts(options);
  const openedPlugins: string[] = [];
  const switchedPresets: string[] = [];
  const shownBlocks: string[] = [];
  const noted = { openedPlugins, switchedPresets, shownBlocks };
  const openReport = makeOpenReport(parts.kernel.messages);
  const props = { ...windowProps(parts, options, noted), openReport };
  render(<AppWindow {...props} />);
  return {
    kernel: parts.kernel,
    program: parts.program,
    project: parts.project,
    userSettings: parts.userSettings,
    projectStorage: parts.projectStorage,
    openedPlugins,
    switchedPresets,
    shownBlocks,
    announcer: props.announcer,
    notifications: props.notifications,
    toolStore: props.toolStore,
    openReport,
    ...parts.fakeEngine,
    ...parts.fakeStorage,
  };
}
