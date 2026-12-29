import { pluginOfName } from '@rbs/plugin-api';
import type {
  ActionsApi,
  AppAction,
  OffPlugin,
  PieceButtonState,
  PieceSpace,
  PluginApi,
} from '@rbs/plugin-api';
import type { AppWindowProps } from './app-window-props';
import { exportFromKey } from './export-from-key';
import { fillWords } from './language-files';
import { listPieces } from './piece-order';

/** One action, and what does it in the window: true once done, false when its button can't be pressed now. */
type Action = AppAction & { act: (props: AppWindowProps) => Promise<boolean> | boolean };

// The list needs no window, so it can be read with no screen.
type ListParts = Pick<AppWindowProps, 'kernel' | 'findText' | 'hiddenPlugins'>;

type WatchButton = (api: PluginApi, show: (state: PieceButtonState) => void) => () => void;

// The spaces whose buttons do something in the project. Adding a file is left out: the browser opens
// its file picker only for a real press.
const BUTTON_SPACES: readonly PieceSpace[] = ['toolbar.end', 'stage.buttons', 'help.menu'];

// A button its plugin greys or hides now can't be pressed.
function isReady(api: PluginApi, watch: WatchButton | undefined): boolean {
  let canPress = true;
  const stop = watch?.(api, (state) => {
    canPress = state.kind === 'ready';
  });
  stop?.();
  return canPress;
}

function listTools({ kernel, findText }: ListParts): Action[] {
  return [...kernel.registry.tools].map(([tool, { title, description }]) => ({
    name: `tool.${tool}`,
    words: fillWords(findText('window.actions.open'), { name: findText(title) }),
    about: description === undefined ? undefined : findText(description),
    act: ({ toolStore }) => {
      toolStore.open(tool);
      return true;
    },
  }));
}

function listExporters({ kernel, findText }: ListParts): Action[] {
  return [...kernel.registry.exporters].map(([exporter, { label }]) => ({
    name: `save.${exporter}`,
    words: fillWords(findText('window.actions.save'), { name: findText(label) }),
    about: findText(`${pluginOfName(exporter)}.description`),
    act: (props) => {
      exportFromKey(props, exporter);
      return true;
    },
  }));
}

/** What a plugin's button or menu item has in common. */
type Pressable = {
  label: string;
  act?: (api: PluginApi) => void;
  watch: WatchButton | undefined;
};

function pressAction({ findText }: ListParts, name: string, item: Pressable): Action {
  return {
    name: `press.${name}`,
    words: findText(item.label),
    act: ({ kernel }) => {
      const api = kernel.apiFor(pluginOfName(name));
      if (!isReady(api, item.watch)) return false;
      item.act?.(api);
      return true;
    },
  };
}

function listPresses(parts: ListParts): Action[] {
  const { registry } = parts.kernel;
  const pieces = BUTTON_SPACES.flatMap((space) => listPieces(registry, space))
    .filter(({ piece }) => piece.act !== undefined)
    .map(({ fullName, piece }) =>
      pressAction(parts, fullName, { ...piece, watch: piece.watchButton }),
    );
  const items = [...registry.projectMenuItems].map(([fullName, item]) =>
    pressAction(parts, fullName, {
      label: item.label,
      act: (api) => {
        item.act(api);
      },
      watch: item.watchItem,
    }),
  );
  return [...pieces, ...items];
}

function listOwnActions({ findText }: ListParts): Action[] {
  return [
    {
      name: 'app.newProject',
      words: findText('window.start.newProject'),
      act: async ({ projectStorage }) => {
        await projectStorage.newProject();
        return true;
      },
    },
    {
      name: 'app.redo',
      words: findText('window.redo'),
      act: ({ project }) => {
        const canRedo = project.canRedo();
        project.redo();
        return canRedo;
      },
    },
    {
      name: 'app.settings',
      words: fillWords(findText('window.actions.open'), {
        name: findText('window.settings.title'),
      }),
      act: ({ toolStore }) => {
        toolStore.openSettings();
        return true;
      },
    },
  ];
}

function listActions(parts: ListParts): Action[] {
  const fromPlugins = [...listTools(parts), ...listPresses(parts), ...listExporters(parts)];
  // Each name is its kind, then the plugin's own full name, like `tool.phrase-maker.grid`.
  const isShown = ({ name }: Action) =>
    !parts.hiddenPlugins.has(pluginOfName(name.slice(name.indexOf('.') + 1)));
  return [...listOwnActions(parts), ...fromPlugins.filter(isShown)];
}

/** Every action's name, words and what it is for, as `api.actions.list()` gives them. */
export function listAppActions(parts: ListParts): AppAction[] {
  return listActions(parts).map(({ name, words, about }) => ({ name, words, about }));
}

function listOffPlugins({ pluginSwitches, hiddenPlugins, findText }: AppWindowProps): OffPlugin[] {
  return pluginSwitches.list
    .filter(({ info, isOn }) => !isOn && !hiddenPlugins.has(info.name))
    .map(({ info }) => ({
      name: info.name,
      title: findText(info.title),
      description: findText(info.description),
    }));
}

/** What the window's buttons, menus and tools do, for a plugin's `api.actions`. */
export function makeAppActions(props: AppWindowProps): ActionsApi {
  return {
    list: () => listAppActions(props),
    run: async (name) => {
      const action = listActions(props).find((found) => found.name === name);
      return action === undefined ? false : action.act(props);
    },
    rename: (title) => props.projectStorage.renameProject(props.project.read().id, title),
    listOffPlugins: () => listOffPlugins(props),
    turnOnPlugins: props.pluginSwitches.turnOn,
    playFrom: async (block, { isLooping = false } = {}) => {
      const answer = await props.run.playFrom(block, isLooping);
      return answer !== 'notReached' && answer !== 'takesNoTime';
    },
  };
}
