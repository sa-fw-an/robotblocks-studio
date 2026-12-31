import { makeListeners } from '@rbs/app';
import type { Kernel } from '@rbs/kernel';
import { pluginOfName } from '@rbs/plugin-api';
import type { Project } from '@rbs/plugin-api';

/** The plugins the project just opened or merged into uses, until the user answers the offer to turn the off ones on. */
export type PluginOffer = {
  read: () => readonly string[];
  subscribe: (listener: () => void) => () => void;
  dismiss: () => void;
};

/** Every plugin a project uses: the ones its file lists, and the ones its blocks come from. */
export function listPluginsUsedBy(project: Project): string[] {
  const used = new Set(project.plugins.map((plugin) => plugin.name));
  for (const block of Object.values(project.blocks)) used.add(pluginOfName(block.name));
  return [...used];
}

/** Makes the offer. Make it before storage opens the last project, so it hears that open too. */
export function makePluginOffer(
  messages: Pick<Kernel['messages'], 'on'>,
  readProject: () => Project,
): PluginOffer {
  let used: readonly string[] = [];
  const listeners = makeListeners();
  function show(plugins: readonly string[]): void {
    used = plugins;
    listeners.tell();
  }
  for (const name of ['program.opened', 'program.merged']) {
    messages.on(name, () => {
      show(listPluginsUsedBy(readProject()));
    });
  }
  return {
    read: () => used,
    subscribe: listeners.subscribe,
    dismiss: () => {
      show([]);
    },
  };
}
