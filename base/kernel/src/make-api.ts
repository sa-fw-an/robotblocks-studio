import { pluginOfName } from '@rbs/plugin-api';
import type {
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
  ToolsApi,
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
  // Set for one that waits for an answer: it stays until then.
  until?: AbortSignal;
};

/** The parts of the upper layers that the entry hands the Kernel, so they show up on each `api`. */
export type BaseParts = Pick<
  PluginApi,
  'program' | 'sharing' | 'engine' | 'time' | 'assets' | 'server' | 'actions'
> & {
  /** Like `api.tools`, but `open` takes the tool's full name, like `phrase-maker.grid`. */
  tools: ToolsApi;
  /** Like `api.files`, less `addOpener` and `beforeReplace`, which the Kernel makes for each plugin. */
  files: Omit<FilesApi, 'addOpener' | 'beforeReplace'>;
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
};

/** A plugin whose `main.ts` has downloaded. `isStarting` is true only while its `start` runs. */
export type LoadedPlugin = { info: PluginInfo; contents: PluginContents; isStarting: boolean };

type KernelParts = { registry: Registry; bus: MessageBus; base: BaseParts };

function isBaseTopic(topic: string): boolean {
  return BASE_TOPICS.includes(topic);
}

/** Throws unless the message is `<plugin>.<a short name in the plugin's messages>`. */
export function checkCanSend(plugin: string, name: string, messages: readonly string[] = []): void {
  const isMine = pluginOfName(name) === plugin && messages.includes(name.slice(plugin.length + 1));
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
    if (canUse(plugin.info, pluginOfName(name))) return;
    throw new Error(`${me} asked for "${name}", but ${pluginOfName(name)} is not in its needs`);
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
      const topic = pluginOfName(name);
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

// An unknown key comes back from the base as itself.
function findWordsOf(base: BaseParts, plugin: string, key: string): string | undefined {
  const fullKey = `${plugin}.${key}`;
  const words = base.findText(fullKey);
  return words === fullKey ? undefined : words;
}

// Fills each `{name}` in a notification's words. A name with no value stays as it is.
function fillValues(words: string, values: Readonly<Record<string, string>> = {}): string {
  return words.replaceAll(/\{(\w+)\}/g, (mark, name: string) => values[name] ?? mark);
}

// A plugin names its words by its own text keys, for the notification and for its action button.
function makeNotify(plugin: LoadedPlugin, base: BaseParts): PluginApi['notify'] {
  const find = (key: string) => base.findText(`${plugin.info.name}.${key}`);
  return (key, options = {}) => {
    const { action } = options;
    base.notify({
      kind: options.kind ?? 'info',
      words: fillValues(find(key), options.values),
      action: action === undefined ? undefined : { words: find(action.label), act: action.act },
      until: options.until,
    });
  };
}

// The list is the plugin's own, made in load order by `register`, so what it adds keeps that order.
// Gives back a function that takes the item out again.
function addToOwnList<Item>(lists: Map<string, Item[]>, me: string, item: Item): () => void {
  const list = lists.get(me);
  if (list === undefined) throw new Error(`${me} added to the files API while it is off`);
  list.push(item);
  return () => {
    const at = list.indexOf(item);
    if (at !== -1) list.splice(at, 1);
  };
}

function makeFiles(plugin: LoadedPlugin, parts: KernelParts): FilesApi {
  const me = plugin.info.name;
  const registry = parts.registry;
  return {
    addOpener: (opener) => addToOwnList(registry.fileOpeners, me, opener),
    beforeReplace: (keep) => addToOwnList(registry.replaceKeepers, me, keep),
    ...parts.base.files,
  };
}

/** Makes the `api` object for one plugin. It knows who is calling, so it can check names. */
export function makePluginApi(plugin: LoadedPlugin, parts: KernelParts): PluginApi {
  return {
    services: makeServices(plugin, parts.registry),
    messages: makeMessages(plugin, parts.bus),
    settings: makeSettings(plugin, parts.base),
    text: {
      // Its own words: the Kernel puts its name in front of the key.
      find: (key) => parts.base.findText(`${plugin.info.name}.${key}`),
      // Every plugin's label names its title `<plugin>.title`.
      pluginTitle: (name) => findWordsOf(parts.base, name, 'title') ?? name,
      findOf: (name, key) => findWordsOf(parts.base, name, key),
    },
    program: parts.base.program,
    sharing: parts.base.sharing,
    blocks: {
      list: () => [...parts.registry.blocks].map(([name, definition]) => ({ name, definition })),
    },
    palettes: {
      list: () => [...parts.registry.palettes].map(([name, definition]) => ({ name, definition })),
    },
    engine: makeEngine(plugin, parts.base),
    time: parts.base.time,
    assets: parts.base.assets,
    files: makeFiles(plugin, parts),
    server: parts.base.server,
    actions: parts.base.actions,
    // A plugin opens only its own tools, by short name.
    tools: {
      ...parts.base.tools,
      open: (name, options) => {
        parts.base.tools.open(`${plugin.info.name}.${name}`, options);
      },
    },
    announce: (key, loudness, values) => {
      const words = parts.base.findText(`${plugin.info.name}.${key}`);
      parts.base.announce(fillValues(words, values), loudness);
    },
    notify: makeNotify(plugin, parts.base),
  };
}
