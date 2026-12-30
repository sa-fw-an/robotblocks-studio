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

/** One action, and what does it: true once done, false when its button can't be pressed now. */
type Action = AppAction & { act: () => Promise<boolean> | boolean };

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

function listTools({ kernel, findText, toolStore }: AppWindowProps): Action[] {
  return [...kernel.registry.tools].map(([tool, { title, description }]) => ({
    name: `tool.${tool}`,
    words: fillWords(findText('window.actions.open'), { name: findText(title) }),
    about: description === undefined ? undefined : findText(description),
    act: () => {
      toolStore.open(tool);
      return true;
    },
  }));
}

function listExporters(props: AppWindowProps): Action[] {
  const { kernel, findText } = props;
  return [...kernel.registry.exporters].map(([exporter, { label }]) => ({
    name: `save.${exporter}`,
    words: fillWords(findText('window.actions.save'), { name: findText(label) }),
    about: findText(`${pluginOfName(exporter)}.description`),
    act: () => {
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

function pressAction(props: AppWindowProps, name: string, item: Pressable): Action {
  const api = props.kernel.apiFor(pluginOfName(name));
  return {
    name: `press.${name}`,
    words: props.findText(item.label),
    act: () => {
      if (!isReady(api, item.watch)) return false;
      item.act?.(api);
      return true;
    },
  };
}

function listPresses(props: AppWindowProps): Action[] {
  const { registry } = props.kernel;
  const pieces = BUTTON_SPACES.flatMap((space) => listPieces(registry, space))
    .filter(({ piece }) => piece.act !== undefined)
    .map(({ fullName, piece }) =>
      pressAction(props, fullName, { ...piece, watch: piece.watchButton }),
    );
  const items = [...registry.projectMenuItems].map(([fullName, item]) =>
    pressAction(props, fullName, {
      label: item.label,
      act: (api) => {
        item.act(api);
      },
      watch: item.watchItem,
    }),
  );
  return [...pieces, ...items];
}

function listOwnActions({ findText, project, projectStorage, toolStore }: AppWindowProps) {
  const own: Action[] = [
    {
      name: 'app.newProject',
      words: findText('window.start.newProject'),
      act: async () => {
        await projectStorage.newProject();
        return true;
      },
    },
    {
      name: 'app.redo',
      words: findText('window.redo'),
      act: () => {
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
      act: () => {
        toolStore.openSettings();
        return true;
      },
    },
  ];
  return own;
}

function listActions(props: AppWindowProps): Action[] {
  const fromPlugins = [...listTools(props), ...listPresses(props), ...listExporters(props)];
  // Each name is its kind, then the plugin's own full name, like `tool.phrase-maker.grid`.
  const isShown = ({ name }: Action) =>
    !props.hiddenPlugins.has(pluginOfName(name.slice(name.indexOf('.') + 1)));
  return [...listOwnActions(props), ...fromPlugins.filter(isShown)];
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
    list: () => listActions(props).map(({ name, words, about }) => ({ name, words, about })),
    run: async (name) => {
      const action = listActions(props).find((found) => found.name === name);
      return action === undefined ? false : action.act();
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
