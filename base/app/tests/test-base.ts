import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import type { BaseParts, Kernel } from '@rbs/kernel';
import { PLUGIN_API_VERSION, defineBlock } from '@rbs/plugin-api';
import type { EditStep, PlainValue, PluginContents, Value } from '@rbs/plugin-api';
import { createProgram, makeEmptyProject } from '@rbs/program';
import type { Program } from '@rbs/program';

function giveZero(): Value {
  return 0;
}

// A small plugin with every kind of thing the editor reads: palettes, colours, slots and mouths.
export const SEA_CONTENTS: PluginContents = {
  blocks: [
    defineBlock({ name: 'start', palette: 'waves', shape: 'start', trigger: 'play' }),
    defineBlock({
      name: 'swim',
      palette: 'waves',
      shape: 'command',
      slots: { far: { type: 'number', default: 4 } },
    }),
    defineBlock({
      name: 'if-wet',
      palette: 'waves',
      shape: 'holder',
      mouths: ['then', 'else'],
      run: () => undefined,
    }),
    defineBlock({ name: 'depth', palette: 'deep', shape: 'value', gives: 'number', run: giveZero }),
  ],
  palettes: [
    { name: 'waves', color: 'waves' },
    { name: 'empty', color: 'waves' },
    { name: 'deep', color: 'night' },
  ],
  colors: { waves: 'blue', night: 'navy' },
};

export function startSea(
  contents: PluginContents = SEA_CONTENTS,
  base: BaseParts = makeBaseStandIns(),
): Promise<Kernel> {
  const info = {
    name: 'sea',
    version: 1,
    api: PLUGIN_API_VERSION,
    title: 'sea.title',
    description: 'sea.description',
    icon: 'wave',
    needs: [],
    optionalNeeds: ['tide'],
  };
  return startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: ['sea'],
    base,
    reportError: (error) => {
      throw error;
    },
  });
}

export function makeProgram(kernel: Kernel): Program {
  const project = makeEmptyProject({ id: 'p1', title: '', now: '', appVersion: '0.1.0' });
  const setup = {
    plugins: [{ name: 'sea', version: 1, upgrades: [] }],
    findBlock: (fullName: string) => kernel.registry.blocks.get(fullName),
    send: (name: string, data: PlainValue) => {
      kernel.messages.send(name, data);
    },
  };
  return createProgram(setup, project);
}

/** An edit step that adds one `sea.swim` block as a new stack. */
export function addSwim(id: string): EditStep {
  return {
    label: 'Add swim',
    source: 'user',
    changes: [
      { kind: 'addBlock', id, block: { name: 'sea.swim', slots: { far: 4 } } },
      { kind: 'addStack', index: 0, stack: { top: id, x: 0, y: 0 } },
    ],
    focus: [id],
  };
}

// Messages are delivered after the sender's current step, so tests wait one step.
export function messagesDelivered(): Promise<void> {
  return Promise.resolve();
}
