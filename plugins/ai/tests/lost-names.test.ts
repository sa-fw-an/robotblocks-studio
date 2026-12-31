import type { BlockDefinition, PluginApi, Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { EMPTY_PROJECT } from '../../../base/plugin-api/tests/empty-project';
import { findLostName } from '../lost-names';
import { startAi } from './stand-ins';

const ACTION: BlockDefinition = {
  name: 'action',
  palette: 'test',
  shape: 'start',
  trigger: 'call',
  slots: { name: { type: 'text', default: 'action' } },
};
const DO: BlockDefinition = {
  name: 'do',
  palette: 'test',
  shape: 'command',
  slots: { name: { type: 'text', default: 'action', options: { kind: 'logic.action' } } },
};

const PRINT: BlockDefinition = {
  name: 'print',
  palette: 'test',
  shape: 'command',
  slots: { value: { type: 'text', default: '' } },
};

async function apiWithActions(): Promise<PluginApi> {
  const api = (await startAi()).apiFor('ai');
  const list = () => [
    { name: 'logic.action', definition: ACTION },
    { name: 'logic.do', definition: DO },
    { name: 'logic.print', definition: PRINT },
  ];
  return { ...api, blocks: { ...api.blocks, list } };
}

function calling(name: string, others: Project['blocks']): Project {
  return {
    ...EMPTY_PROJECT,
    blocks: { d: { name: 'logic.do', slots: { name } }, ...others },
  };
}

test('a call of an action nobody made is told with the names there are', async () => {
  const api = await apiWithActions();
  const jump = { name: 'logic.action', slots: { name: 'jump' } };

  expect(findLostName(api, calling('jmp', { jump }), () => true)).toBe(
    'no logic action block is called "jmp". Their names are "jump"',
  );
  expect(findLostName(api, calling('Jump', { jump }), () => true)).toBeUndefined();
});

test('a name an action may get while the program runs is let through', async () => {
  const api = await apiWithActions();
  const jump = { name: 'logic.action', slots: { name: 'jump' } };
  const plugged = { name: 'logic.action', slots: { name: { block: 'v' } } };
  const text = { name: 'logic.print', slots: { value: 'jmp' } };

  expect(findLostName(api, calling('jmp', { plugged }), () => true)).toBeUndefined();
  expect(findLostName(api, calling('jmp', { jump, text }), () => true)).toBeUndefined();
});
