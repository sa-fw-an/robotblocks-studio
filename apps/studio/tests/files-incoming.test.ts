import type { Project, ProjectAsset, ProjectBlock } from '@rbs/plugin-api';
import { copyBlocks, makeEmptyProject, pasteFragment } from '@rbs/program';
import type { PasteSetup } from '@rbs/program';
import { expect, test } from 'vitest';
import { startTestBase } from './test-base';

const VOICE: ProjectAsset = {
  id: 'a1',
  name: 'voice.wav',
  type: 'audio/wav',
  size: 4,
  hash: 'voice-hash',
  file: 'assets/a1.wav',
};
const CAT: ProjectAsset = {
  ...VOICE,
  id: 'a2',
  name: 'cat.png',
  type: 'image/png',
  hash: 'cat-hash',
};

// A sampler with a sample from the voice file, a picture of the cat, and set instrument playing a custom sample.
function filesProject(): Project {
  const empty = makeEmptyProject({ id: 'p_files', title: '', now: '', appVersion: '0.1.0' });
  const blocks: Record<string, ProjectBlock> = {
    s1: { name: 'sampler.sampler', inside: { do: 's2' } },
    s2: { name: 'sampler.sample-instrument', slots: { name: 'voice', file: { asset: 'a1' } } },
    i1: { name: 'media.image', slots: { file: { asset: 'a2' } } },
    m1: { name: 'music.set-instrument', slots: { instrument: 'sampler.file-a1-C4' } },
  };
  const stacks = [
    { top: 's1', x: 0, y: 0 },
    { top: 'm1', x: 0, y: 200 },
  ];
  return { ...empty, blocks, stacks, assets: [VOICE, CAT] };
}

function placeSetup(): PasteSetup {
  let count = 0;
  return {
    label: 'Paste',
    at: { x: 600, y: 0 },
    makeId: () => {
      count += 1;
      return `n${count}`;
    },
    storedAssetHashes: new Set(['voice-hash', 'cat-hash']),
  };
}

async function startEmpty() {
  const base = await startTestBase(['media', 'sampler']);
  const empty = makeEmptyProject({ id: 'p_here', title: '', now: '', appVersion: '0.1.0' });
  // The project already holds the voice file under its own id, so the incoming one is reused.
  base.program.open(JSON.stringify({ ...empty, assets: [{ ...VOICE, id: 'mine' }] }));
  return base;
}

// Each file slot and each instrument that names a file, as the project now has them.
function fileReferences(project: Project) {
  const byName = (name: string) =>
    Object.values(project.blocks).find((block) => block.name === name);
  const hashOf = (slot: unknown) =>
    project.assets.find(
      (asset) =>
        typeof slot === 'object' && slot !== null && 'asset' in slot && asset.id === slot.asset,
    )?.hash;
  return {
    sample: hashOf(byName('sampler.sample-instrument')?.slots?.file),
    picture: hashOf(byName('media.image')?.slots?.file),
    instrument: byName('music.set-instrument')?.slots?.instrument,
  };
}

const KEPT = { sample: 'voice-hash', picture: 'cat-hash', instrument: 'sampler.file-mine-C4' };

test('a merged sample, picture and custom sample instrument keep their files', async () => {
  const base = await startEmpty();

  base.program.merge(JSON.stringify(filesProject()), placeSetup());

  expect(fileReferences(base.program.read())).toEqual(KEPT);
});

test('pasted sample, picture and custom sample instrument keep their files', async () => {
  const base = await startEmpty();
  const fragment = copyBlocks(filesProject(), ['s1', 'm1', 'i1'], base.programSetup);

  const paste = pasteFragment(fragment, base.program.read(), base.programSetup, placeSetup());
  if (paste === undefined) throw new Error('Expected a fragment');
  base.program.apply(paste.step);

  expect(fileReferences(base.program.read())).toEqual(KEPT);
});
