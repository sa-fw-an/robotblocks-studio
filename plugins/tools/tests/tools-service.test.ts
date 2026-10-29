import type { Project } from '@rbs/plugin-api';
import { expect, test } from 'vitest';
import { freeActionName } from '../action-name';
import { addStackStep } from '../new-stack';
import { listSetup } from '../setup-blocks';

function makeProject(): Project {
  return {
    format: 1,
    id: 'p1',
    title: 'Song',
    created: '',
    modified: '',
    app: '',
    plugins: [],
    settings: {},
    pluginData: {},
    assets: [],
    stacks: [{ top: 'tool1', x: 100, y: 60 }],
    blocks: {
      tool1: { name: 'keys.keyboard', inside: { do: 'b2' } },
      b2: { name: 'music.note', inside: { do: 'b3' }, next: 'b4' },
      b3: { name: 'music.pitch' },
      b4: { name: 'music.set-tempo' },
    },
  };
}

test('the setup is every block in the tool block, in reading order, inside blocks too', () => {
  const names = listSetup(makeProject(), 'tool1').map((found) => found.id);

  expect(names).toEqual(['b2', 'b3', 'b4']);
});

test('a tool opened from Settings, with no tool block, has no setup', () => {
  expect(listSetup(makeProject(), undefined)).toEqual([]);
});

test('a written stack is one edit step: its blocks with fresh ids, then the stack', () => {
  const step = addStackStep(
    makeProject(),
    [
      { name: 'music.note', slots: { value: '1/8' }, inside: { do: [{ name: 'music.rest' }] } },
      { name: 'music.note', slots: { value: '1/4' } },
    ],
    'keys.makeBlocks',
  );

  expect(step).toEqual({
    label: 'keys.makeBlocks',
    source: 'tool',
    changes: [
      { kind: 'addBlock', id: 'tool4', block: { name: 'music.rest' } },
      {
        kind: 'addBlock',
        id: 'tool2',
        block: {
          name: 'music.note',
          slots: { value: '1/8' },
          next: 'tool3',
          inside: { do: 'tool4' },
        },
      },
      { kind: 'addBlock', id: 'tool3', block: { name: 'music.note', slots: { value: '1/4' } } },
      { kind: 'addStack', index: 1, stack: { top: 'tool2', x: 420, y: 60 } },
    ],
    focus: ['tool2'],
  });
});

test('a saved action takes the word, or the word with the first free number', () => {
  const project = makeProject();
  project.blocks.a1 = { name: 'logic.action', slots: { name: 'Stair' } };
  project.blocks.a2 = { name: 'logic.action', slots: { name: 'stair1' } };

  expect(freeActionName(project, 'stair')).toBe('stair2');
  expect(freeActionName(project, 'arpeggio')).toBe('arpeggio');
});
