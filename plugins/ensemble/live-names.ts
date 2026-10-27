import { isPlainObject } from '@rbs/plugin-api';
import type { PluginApi, Project, SentMessage } from '@rbs/plugin-api';
import { nameMembers } from './members';
import type { Member } from './members';
import type { EnsembleService } from './services';

// The new names `set-name` gave in the live run, by stack. Only a live run's messages reach
// the plugins, so a headless render never changes them (07 §13.2).
const liveNewNames = new WeakMap<PluginApi, Map<string, string>>();

function startStacks(project: Project): Member[] {
  return project.stacks.flatMap((stack) => {
    const top = project.blocks[stack.top];
    if (top?.name !== 'logic.start') return [];
    const name = top.slots?.name;
    return [{ stack: stack.top, name: typeof name === 'string' ? name : '' }];
  });
}

function hearNewName(newNames: Map<string, string>, message: SentMessage): void {
  const data = message.data;
  if (!isPlainObject(data) || typeof data.stack !== 'string' || typeof data.name !== 'string') {
    return;
  }
  newNames.set(data.stack, data.name);
}

/** Gives the `ensemble` service, and follows `set-name` in the live run. Call it once, in `start`. */
export function startLiveNames(api: PluginApi): void {
  const newNames = new Map<string, string>();
  liveNewNames.set(api, newNames);
  api.messages.on('ensemble.renamed', (message) => {
    hearNewName(newNames, message);
  });
  const service: EnsembleService = {
    memberName(stack) {
      const starts = startStacks(api.program.read());
      const members = nameMembers(starts, Object.fromEntries(newNames));
      return members.find((member) => member.stack === stack)?.name;
    },
  };
  api.services.provide('ensemble', service);
}

/** Play: every turtle goes back to its start block's name, as the shared memory does. */
export function forgetLiveNames(api: PluginApi): void {
  liveNewNames.get(api)?.clear();
}
