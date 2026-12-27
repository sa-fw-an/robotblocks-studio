import { expect, test } from 'vitest';
import { mapPlaces } from '../../src/access/block-places';
import { describeBlock, describeSlot, nameBlock } from '../../src/access/block-words';
import type { Reading } from '../../src/access/block-words';
import { describeSpot } from '../../src/access/spot-words';
import { makeSeaProject, readSea, startSeaProject } from './sea-project';

async function readSeaProject(language = {}) {
  const sea = await startSeaProject(makeSeaProject(), language);
  const reading = readSea(sea);
  const places = mapPlaces(reading.project, (fullName) => sea.lookUp(fullName)?.definition);
  return { reading, places };
}

function describe(reading: Reading, places: ReturnType<typeof mapPlaces>, id: string): string {
  const place = places.get(id);
  if (place === undefined) throw new Error(`no place for ${id}`);
  return describeBlock(reading, id, place);
}

test('a block is named by its label followed by its slot values', async () => {
  const { reading } = await readSeaProject();

  expect(nameBlock(reading, 'l1')).toBe('loop 2');
});

test('a plugged-in Value is read in its slot by its own name', async () => {
  const { reading } = await readSeaProject();

  expect(nameBlock(reading, 'b1')).toBe('swim depth');
});

test('a slot is read as its name and value, and yes/no values as words', async () => {
  const { reading } = await readSeaProject();

  expect(describeSlot(reading, 'a1', 'far')).toBe('how far: 4');
  expect(describeSlot(reading, 'w1', 'test')).toBe('test: yes');
});

test('a slot nobody changed is read as its default', async () => {
  const { reading } = await readSeaProject();
  const project = structuredClone(reading.project);
  project.blocks.a1 = { name: 'sea.swim' };

  expect(describeSlot({ ...reading, project }, 'a1', 'far')).toBe('how far: 4');
});

test('an empty text slot is read as empty', async () => {
  const { reading } = await readSeaProject();
  const project = structuredClone(reading.project);
  project.blocks.a1 = { name: 'sea.swim', slots: { far: '' } };

  expect(describeSlot({ ...reading, project }, 'a1', 'far')).toBe('how far: empty');
});

test('a block with an empty slot says so in its name', async () => {
  const { reading } = await readSeaProject();
  const project = structuredClone(reading.project);
  project.blocks.a1 = { name: 'sea.collect', slots: { shell: null } };

  expect(nameBlock({ ...reading, project }, 'a1')).toBe('collect empty');
});

test('a plugin slot value is read in the words its slot type gives', async () => {
  const { reading } = await readSeaProject();
  const project = structuredClone(reading.project);
  project.blocks.a1 = { name: 'sea.collect', slots: { shell: { kind: 'conch' } } };

  expect(nameBlock({ ...reading, project }, 'a1')).toBe('collect conch shell');
  expect(describeSlot({ ...reading, project }, 'a1', 'shell')).toBe('shell: conch shell');
});

test('a Value of a plugin type says the type by its short name', async () => {
  const { reading } = await readSeaProject();
  const project = structuredClone(reading.project);
  project.blocks.v1 = { name: 'sea.pearl' };
  const places = mapPlaces(project, (fullName) => reading.lookUp(fullName)?.definition);

  expect(describe({ ...reading, project }, places, 'v1')).toMatch(/^pearl, value, shell,/);
});

test('a block label says its name, shape, holder and place in its row', async () => {
  const { reading, places } = await readSeaProject();

  expect(describe(reading, places, 'l1')).toBe(
    'loop 2, holder, 1 mouth, inside start, block 2 of 2',
  );
});

test('a block in a labelled mouth says which mouth it is in', async () => {
  const { reading, places } = await readSeaProject();

  expect(describe(reading, places, 'c2')).toBe(
    'swim 2, command, inside if wet yes, else, block 1 of 1',
  );
});

test('a plugged-in Value says which slot it is in', async () => {
  const { reading, places } = await readSeaProject();

  expect(describe(reading, places, 'v1')).toBe('depth, value, number, in how far of swim depth');
});

test('a Value with a mouth says so', async () => {
  const { reading } = await readSeaProject();
  const project = structuredClone(reading.project);
  project.blocks.v1 = { name: 'sea.count' };
  const places = mapPlaces(project, (fullName) => reading.lookUp(fullName)?.definition);

  expect(describe({ ...reading, project }, places, 'v1')).toMatch(
    /^count, value, number, 1 mouth,/,
  );
});

test('a placeholder is read by its name without the plugin, as not available', async () => {
  const { reading, places } = await readSeaProject();
  const project = structuredClone(reading.project);
  project.blocks.d1 = { name: 'old-app.openpalette' };

  expect(describe({ ...reading, project }, places, 'd1')).toBe(
    'openpalette, not available, block 1 of 1',
  );
});

test('a collapsed block says how many blocks it hides', async () => {
  const { reading, places } = await readSeaProject();
  const project = structuredClone(reading.project);
  project.blocks.l1 = { ...project.blocks.l1, name: 'sea.loop', collapsed: true };

  expect(describe({ ...reading, project }, places, 'l1')).toContain('2 blocks hidden');
});

test('a spot after a block also says what holds that block', async () => {
  const { reading, places } = await readSeaProject();

  expect(describeSpot(reading, places, { kind: 'next', block: 'a1' })).toBe(
    'after swim 4, inside start',
  );
  expect(describeSpot(reading, places, { kind: 'mouth', block: 'w1', mouth: 'else' })).toBe(
    'inside if wet yes, else',
  );
  expect(describeSpot(reading, places, { kind: 'newStack', x: 0, y: 0 })).toBe('new stack here');
});

test('A pseudo-language with reversed word order lays out correctly', async () => {
  const reversed = {
    access: {
      nameWithValues: '{values} {label}',
      insideBlock: '{block} inside',
      spots: { next: '{block} after' },
    },
  };
  const { reading, places } = await readSeaProject(reversed);

  expect(describeSpot(reading, places, { kind: 'next', block: 'a1' })).toBe(
    '4 swim after, start inside',
  );
});
