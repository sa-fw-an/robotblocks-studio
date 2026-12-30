import type { ReactNode } from 'react';
import { render } from '@testing-library/react';
import type { ActionsApi, FilesApi, PlainValue, PluginContents, PluginInfo } from '@rbs/plugin-api';
import {
  connectProgram,
  makeFindText,
  makeOpenReport,
  makeToolStore,
  watchInstallOffer,
} from '../src/index';
import type { ExampleProject, FindText, SettingsLinks, ToolStore } from '../src/index';
import { makeAnnouncer } from '../src/access/announcer';
import { makeNotificationStore } from '../src/notifications/notification-store';
import type { NotificationStore } from '../src/notifications/notification-store';
import { AppWindow } from '../src/window/AppWindow';
import { BASE_ENGLISH, makeLanguageFiles } from '../src/window/language-files';
import { connectRun } from '../src/window/run-source';
import { keepUserSettings } from '../src/window/user-settings';
import { startProjectStorage } from '../src/storage/index';
import type { FirstBlocks } from '../src/storage/index';
import { listReplaceKeepers, makeBaseStandIns } from '@rbs/kernel';
import type { BaseParts, Kernel } from '@rbs/kernel';
import type { Program } from '@rbs/program';
import { makeMemoryDatabase } from './memory-database';
import { SEA_WITH_PIECES, SEA_WORDS, Words } from './sea-pieces';
import { makeProgram, startSea } from './test-base';
import { makeFakeEngine, makeFakeMessages, makeFakeStorage } from './window-fakes';

type WindowOptions = {
  hiddenPlugins?: ReadonlySet<string>;
  // Plugins the app has besides Sea, all off.
  offPlugins?: readonly PluginInfo[];
  contents?: PluginContents;
  stored?: Record<string, PlainValue>;
  isHomeAtStart?: boolean;
  isLinkVisit?: boolean;
  findText?: FindText;
  wordsLanguage?: string;
  addStartBlock?: () => void;
  firstBlocks?: () => FirstBlocks;
  examples?: readonly ExampleProject[];
  hideOrShowBlocks?: () => void;
  workspace?: ReactNode;
  palettes?: ReactNode;
};

const TIDE_NAME = 'Tide';
const ENGLISH = makeLanguageFiles(BASE_ENGLISH, { sea: SEA_WORDS });

// The parts that exist only later: the Program once it is made, and the window's way of opening save files.
type LateParts = { program?: Program; openProject?: FilesApi['openProject']; actions?: ActionsApi };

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
  const { open, showBlock, showPalette, openSettings } = toolStore;
  return {
    ...standIns,
    findText: makeFindText(ENGLISH, ENGLISH),
    program: joinedProgram(late),
    tools: { ...standIns.tools, open, showBlock, showPalette, openSettings },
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

// The window's parts: the sea plugin started by the Kernel, a fake engine, and storage in memory.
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
  const { storage } = fakeStorage;
  const userSettings = keepUserSettings(storage, await storage.readUserSettings());
  const realStorage = startProjectStorage({
    database: makeMemoryDatabase(),
    program,
    source: project,
    channelName: 'window-test',
    appVersion: '0.1.0',
    onOpenElsewhere: () => undefined,
    onOpenOnlyHere: () => undefined,
    messages: kernel.messages,
    replaceKeepers: () => listReplaceKeepers(kernel.registry),
    firstBlocks: options.firstBlocks,
  });
  // The fake keeps the settings and the save state, so tests can read and send them.
  const projectStorage = { ...realStorage, appStorage: storage };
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

// The plugins page says what it is, with its Tools group and a button for each plugin section it can open.
function PluginsPageStandIn({ sectionNames, openSection }: SettingsLinks) {
  return (
    <>
      <Words text="The plugins page" />
      <section data-plugin-group="blocks">
        <div data-plugin="tide">
          <input type="checkbox" role="switch" aria-label={TIDE_NAME} />
        </div>
      </section>
      <section data-plugin-group="tools" />
      {sectionNames.map((name) => (
        <button
          key={name}
          type="button"
          onClick={() => {
            openSection(name);
          }}
        >{`Open ${name}`}</button>
      ))}
    </>
  );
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
    guide: () => <Words text="the guide's pages" />,
    blockHelp: () => <Words text="every block's help" />,
    isDragging: false,
  };
}

// Everything the window is handed.
function windowProps(parts: WindowParts, options: WindowOptions, noted: { shownBlocks: string[] }) {
  const { kernel, fakeEngine } = parts;
  return {
    ...editorStandIns(noted.shownBlocks),
    addStartBlock: options.addStartBlock,
    palettes: options.palettes ?? <Words text="palettes" />,
    workspace: options.workspace ?? <Words text="workspace" />,
    hideOrShowBlocks: options.hideOrShowBlocks ?? (() => undefined),
    kernel,
    messages: kernel.messages,
    engine: fakeEngine.engine,
    run: parts.run,
    project: parts.project,
    userSettings: parts.userSettings,
    isHomeAtStart: options.isHomeAtStart ?? false,
    isLinkVisit: options.isLinkVisit ?? false,
    findText: options.findText ?? makeFindText(ENGLISH, ENGLISH),
    appVersion: '4.5.6',
    wordsLanguage: options.wordsLanguage ?? 'en',
    languages: { en: 'English' },
    ...parts.voices,
    projectStorage: parts.projectStorage,
    examples: options.examples ?? [],
    pluginsPage: (links: SettingsLinks) => <PluginsPageStandIn {...links} />,
    pluginSwitches: {
      list: (options.offPlugins ?? []).map((info) => ({ info, isOn: false, isInPreset: false })),
      turnOn: () => undefined,
      turnOff: () => undefined,
    },
    hiddenPlugins: options.hiddenPlugins ?? new Set<string>(),
    toolStore: parts.toolStore,
    blocksPicture: () => '<svg>blocks</svg>',
    playerPage: () => Promise.resolve('<html>player</html>'),
    mergeSpot: () => ({ x: 900, y: 40 }),
    installOffer: watchInstallOffer(window),
    keepWindowParts: (kept: Pick<FilesApi, 'openProject'> & { actions: ActionsApi }) => {
      parts.late.openProject = kept.openProject;
      parts.late.actions = kept.actions;
    },
  };
}

/** Starts the sea plugin with the Kernel and draws the whole window around it. */
export async function showWindow(options: WindowOptions = {}) {
  const parts = await startWindowParts(options);
  const shownBlocks: string[] = [];
  const noted = { shownBlocks };
  const openReport = makeOpenReport(parts.kernel.messages);
  const props = { ...windowProps(parts, options, noted), openReport };
  render(<AppWindow {...props} />);
  return {
    kernel: parts.kernel,
    program: parts.program,
    project: parts.project,
    run: parts.run,
    userSettings: parts.userSettings,
    projectStorage: parts.projectStorage,
    actions: () => {
      if (parts.late.actions === undefined) throw new Error('The window is not drawn yet');
      return parts.late.actions;
    },
    shownBlocks,
    announcer: props.announcer,
    notifications: props.notifications,
    toolStore: props.toolStore,
    openReport,
    ...parts.fakeEngine,
    ...parts.fakeStorage,
  };
}
