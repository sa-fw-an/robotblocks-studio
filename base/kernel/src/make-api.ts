import type {
  BlockId,
  EngineApi,
  FilesApi,
  MessagesApi,
  NotificationKind,
  PlainValue,
  PluginApi,
  PluginContents,
  PluginInfo,
  ServiceName,
  ServicesApi,
  SettingDefinition,
  SettingsApi,
} from '@rbs/plugin-api';
import type { MessageBus } from './message-bus';
import { isOwnedBy } from './registry';
import type { Registry } from './registry';

// The base's own topics. Any plugin may listen to them; only the base sends them.
const BASE_TOPICS = ['run', 'time', 'program', 'app', 'settings', 'plugins', 'network'];

/** A notification with its words found, as the window shows it. */
export type WindowNotification = {
  kind: NotificationKind;
  words: string;
  action?: { words: string; act: () => void };
};

/** The parts of the upper layers that the entry hands the Kernel, so they show up on each `api`. */
export type BaseParts = Pick<PluginApi, 'program' | 'engine' | 'time' | 'assets'> & {
  /** Opens a tool window by the tool's full name, like `phrase-maker.grid`. */
  openTool(fullName: string, options?: { openedFrom?: BlockId }): void;
  /** Scrolls the editor to a block and flashes it, for `api.tools.showBlock`. */
  showBlock(id: BlockId): void;
  /** Starts a run as the Play button does, for `api.tools.play`. */
  play(): Promise<boolean>;
  /** A setting's value by full name, like `stage.keepDrawing`: the stored value if it fits the setting, else its default. */
  readSetting(fullName: string, setting: SettingDefinition): PlainValue;
  /** Changes a user setting by full name and stores it. A user setting is not an edit step, so undo skips it. */
  changeUserSetting(fullName: string, value: PlainValue): void;
  /** The words for a full text key, like `logic.title`, in the current language. */
  findText(fullKey: string): string;
  /** Says words out loud through the app's one screen-reader announcer. */
  announce(words: string, loudness?: 'polite' | 'assertive'): void;
  /** Shows a notification in the window, which screen readers hear too. */
  notify(notification: WindowNotification): void;
  /** The open project's save file, for `api.files.saveFile`. */
  saveFile: FilesApi['saveFile'];
  /** Reads save file bytes without opening them, for `api.files.readFile`. */
  readFile: FilesApi['readFile'];
  /** Opens save file bytes the way Open a file… does, for `api.files.openProject`. */
  openProject: FilesApi['openProject'];
  /** The shared server's address with no slash at the end, or null when none is set. */
  serverAddress(): string | null;
};

/** A plugin whose `main.ts` has downloaded. `isStarting` is true only while its `start` runs. */
export type LoadedPlugin = { info: PluginInfo; contents: PluginContents; isStarting: boolean };

type KernelParts = { registry: Registry; bus: MessageBus; base: BaseParts };

function ownerOf(name: string): string {
  return name.split('.')[0] ?? name;
}

function isBaseTopic(topic: string): boolean {
  return BASE_TOPICS.includes(topic);
}

/** Throws unless the message is `<plugin>.<a short name in the plugin's messages>`. */
export function checkCanSend(plugin: string, name: string, messages: readonly string[] = []): void {
  const isMine = ownerOf(name) === plugin && messages.includes(name.slice(plugin.length + 1));
  if (!isMine) throw new Error(`${plugin} can't send "${name}": it isn't in its messages`);
}

// A plugin may use only itself and the plugins it lists in needs or optional needs.
function canUse(info: PluginInfo, otherPlugin: string): boolean {
  if (otherPlugin === info.name || info.needs.includes(otherPlugin)) return true;
  return info.optionalNeeds?.includes(otherPlugin) ?? false;
}

function checkCanProvide(plugin: LoadedPlugin, name: string, registry: Registry): void {
  const me = plugin.info.name;
  if (!plugin.isStarting) throw new Error(`${me} gave "${name}" after start`);
  if (!isOwnedBy(name, me)) throw new Error(`${me} can't give "${name}": it isn't ${me}'s name`);
  if (registry.services.has(name)) throw new Error(`${me} gave "${name}" twice`);
}

function makeServices(plugin: LoadedPlugin, registry: Registry): ServicesApi {
  const me = plugin.info.name;
  function checkCanUse(name: string): void {
    if (canUse(plugin.info, ownerOf(name))) return;
    throw new Error(`${me} asked for "${name}", but ${ownerOf(name)} is not in its needs`);
  }

  return {
    provide(name, service) {
      checkCanProvide(plugin, name, registry);
      registry.services.set(name, service);
    },
    get<Service>(name: ServiceName<Service>): Service {
      checkCanUse(name);
      const service = registry.services.get(name);
      if (service === undefined) throw new Error(`${me} needs "${name}", but it is off`);
      // The name carries the service's type, which comes from its provider's services.ts.
      return service as Service;
    },
    find<Service>(name: ServiceName<Service>): Service | undefined {
      checkCanUse(name);
      return registry.services.get(name) as Service | undefined;
    },
  };
}

function makeSettings(plugin: LoadedPlugin, base: BaseParts): SettingsApi {
  return {
    read<Setting extends SettingDefinition>(setting: Setting): Setting['default'] {
      // The entry gives back the stored value only if it fits the setting, else its default.
      return base.readSetting(`${plugin.info.name}.${setting.name}`, setting) as Setting['default'];
    },
    change(setting, value) {
      const fullName = `${plugin.info.name}.${setting.name}`;
      // The project changes only by edit steps, so a project setting can't change here.
      if (setting.scope !== 'user') throw new Error(`${fullName} is a project setting`);
      base.changeUserSetting(fullName, value);
    },
  };
}

function makeMessages(plugin: LoadedPlugin, bus: MessageBus): MessagesApi {
  const info = plugin.info;
  return {
    send(name, data) {
      checkCanSend(info.name, name, plugin.contents.messages);
      bus.send({ name, data });
    },
    on(name, hear) {
      const topic = ownerOf(name);
      if (!isBaseTopic(topic) && !canUse(info, topic)) {
        throw new Error(`${info.name} can't listen to "${name}": ${topic} is not in its needs`);
      }
      return bus.on(name, hear, info.name);
    },
  };
}

// A plugin records bookings only under its own names, like `stage.drawing`.
function makeEngine(plugin: LoadedPlugin, base: BaseParts): EngineApi {
  const me = plugin.info.name;
  return {
    ...base.engine,
    record(name, runTime, data) {
      if (!isOwnedBy(name, me) || name === me) {
        throw new Error(`${me} can't record "${name}": it isn't ${me}'s name`);
      }
      base.engine.record(name, runTime, data);
    },
  };
}

// Every plugin's label names its title `<plugin>.title`; an unknown key comes back as itself.
function findPluginTitle(base: BaseParts, plugin: string): string {
  const key = `${plugin}.title`;
  const words = base.findText(key);
  return words === key ? plugin : words;
}

// A plugin names its words by its own text keys, for the notification and for its action button.
function makeNotify(plugin: LoadedPlugin, base: BaseParts): PluginApi['notify'] {
  const find = (key: string) => base.findText(`${plugin.info.name}.${key}`);
  return (key, options = {}) => {
    const { action } = options;
    base.notify({
      kind: options.kind ?? 'info',
      words: find(key),
      action: action === undefined ? undefined : { words: find(action.label), act: action.act },
    });
  };
}

// The list is the plugin's own, made in load order by `register`, so openers keep that order.
function makeFiles(plugin: LoadedPlugin, parts: KernelParts): FilesApi {
  const me = plugin.info.name;
  const registry = parts.registry;
  return {
    addOpener(opener) {
      const openers = registry.fileOpeners.get(me);
      if (openers === undefined) throw new Error(`${me} added a file opener while it is off`);
      openers.push(opener);
      return () => {
        const at = openers.indexOf(opener);
        if (at !== -1) openers.splice(at, 1);
      };
    },
    saveFile: parts.base.saveFile,
    readFile: parts.base.readFile,
    openProject: parts.base.openProject,
  };
}

/** Makes the `api` object for one plugin. It knows who is calling, so it can check names. */
export function makePluginApi(plugin: LoadedPlugin, parts: KernelParts): PluginApi {
  return {
    services: makeServices(plugin, parts.registry),
    messages: makeMessages(plugin, parts.bus),
    settings: makeSettings(plugin, parts.base),
    // A plugin finds only its own words: the Kernel puts its name in front of the key.
    text: {
      find: (key) => parts.base.findText(`${plugin.info.name}.${key}`),
      pluginTitle: (name) => findPluginTitle(parts.base, name),
    },
    program: parts.base.program,
    blocks: {
      find: (fullName) => parts.registry.blocks.get(fullName),
      list: () => [...parts.registry.blocks.keys()],
    },
    engine: makeEngine(plugin, parts.base),
    time: parts.base.time,
    assets: parts.base.assets,
    files: makeFiles(plugin, parts),
    server: { address: () => parts.base.serverAddress() },
    // A plugin opens only its own tools, by short name.
    tools: {
      open: (name, options) => {
        parts.base.openTool(`${plugin.info.name}.${name}`, options);
      },
      showBlock: (id) => {
        parts.base.showBlock(id);
      },
      play: () => parts.base.play(),
    },
    announce: (key, loudness) => {
      parts.base.announce(parts.base.findText(`${plugin.info.name}.${key}`), loudness);
    },
    notify: makeNotify(plugin, parts.base),
  };
}
