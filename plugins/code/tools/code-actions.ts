import type { PluginApi, RunState, ToolAction } from '@rbs/plugin-api';
import { writeExampleProgram } from '../example-program';
import type { CodeConsole } from './use-code-console';

/** Puts the code on the clipboard, and says whether it worked. */
function copyCode(api: PluginApi, code: string): void {
  navigator.clipboard.writeText(code).then(
    () => {
      api.announce('copied');
    },
    () => {
      api.notify('cantCopy', { kind: 'warning' });
    },
  );
}

/** Plays as the Play button does, and says in the console why when no stack starts on Play. */
export async function playProject(api: PluginApi, output: CodeConsole): Promise<void> {
  const hasStarted = await api.tools.play();
  if (!hasStarted) output.add({ kind: 'note', words: api.text.find('console.nothingPlays') });
}

type MoreParts = { api: PluginApi; code: string; output: CodeConsole };

/** The ⋯ menu's less used actions, the same while viewing and editing. */
export function moreActions({ api, code, output }: MoreParts): ToolAction[] {
  const find = (key: string) => api.text.find(key);
  return [
    {
      name: 'copy',
      label: find('copy'),
      icon: 'copy',
      isDisabled: code.trim() === '',
      act: () => {
        copyCode(api, code);
      },
    },
    {
      name: 'console',
      label: find(output.isShown ? 'console.hide' : 'console.show'),
      icon: 'panels',
      act: () => {
        output.setIsShown(!output.isShown);
      },
    },
  ];
}

/** Opens the editor with an example program. Only for viewing: while editing it would throw the typed code away. */
export function exampleAction(api: PluginApi, loadExample: (text: string) => void): ToolAction {
  return {
    name: 'example',
    label: api.text.find('loadExample'),
    icon: 'examples',
    act: () => {
      loadExample(writeExampleProgram(api.blocks, api.text.find('cantShow')));
    },
  };
}

/** The bar's run actions: Play when stopped, Stop while running, and Continue, Step and Stop while paused. */
export function runActions(
  api: PluginApi,
  status: RunState,
  play: () => void,
): { main: ToolAction; others: ToolAction[] } {
  const find = (key: string) => api.text.find(key);
  const stop: ToolAction = {
    name: 'stop',
    label: find('stop'),
    icon: 'stop',
    act: () => {
      api.tools.stop();
    },
  };
  if (status === 'stopped') {
    return { main: { name: 'play', label: find('play'), icon: 'play', act: play }, others: [] };
  }
  if (status === 'running') return { main: stop, others: [] };
  const step: ToolAction = {
    name: 'step',
    label: find('step'),
    icon: 'step',
    act: () => void api.tools.step(),
  };
  return {
    main: {
      name: 'continue',
      label: find('continue'),
      icon: 'play',
      act: () => {
        api.tools.resume();
      },
    },
    others: [step, stop],
  };
}
