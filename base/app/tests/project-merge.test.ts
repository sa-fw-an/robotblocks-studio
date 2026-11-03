// @vitest-environment happy-dom
import { expect, test } from 'vitest';
import type { Project } from '@rbs/plugin-api';
import { writeSaveFile } from '@rbs/program';
import { makeOpenReport } from '../src/index';
import { hashBytes } from '../src/storage/asset-blobs';
import { startStorage } from './storage-base';
import { addSwim, messagesDelivered } from './test-base';

const AT = { x: 600, y: 40 };

// Opens a new project with one swim block, so there is something to merge into.
async function startWithSwim() {
  const started = await startStorage();
  await started.storage.openLastProject();
  started.source.apply(addSwim('b1'));
  return started;
}

async function makePicture(id: string) {
  const bytes = new Uint8Array([5, 6, 7, 8]);
  const hash = await hashBytes(bytes);
  const asset = { id, name: 'cat.png', type: 'image/png', size: 4, hash, file: `assets/${id}.png` };
  return { bytes, hash, asset };
}

function otherProjectText(project: Project, extra: Partial<Project> = {}): string {
  const other = {
    ...project,
    id: 'p_other',
    title: 'Other',
    blocks: { b1: { name: 'sea.swim', slots: { far: 9 } } },
    stacks: [{ top: 'b1', x: 0, y: 0 }],
  };
  return JSON.stringify({ ...other, ...extra });
}

test('merging a stored project adds its blocks, and both projects keep their ids', async () => {
  const { storage, program } = await startWithSwim();
  const firstId = program.read().id;
  await storage.newProject();
  const otherId = program.read().id;
  program.apply(addSwim('o1'));
  await storage.flush();
  await storage.openProject(firstId);

  await storage.mergeProject(otherId, AT);

  expect(program.read().id).toBe(firstId);
  expect(Object.keys(program.read().blocks)).toHaveLength(2);
  expect(program.read().stacks.at(-1)).toMatchObject(AT);
  expect((await storage.listProjects()).map((project) => project.id)).toContain(otherId);
});

test('merging a file brings its pictures along, and leaves My Projects as it was', async () => {
  const { storage, program } = await startWithSwim();
  const picture = await makePicture('a1');
  const projectText = otherProjectText(program.read(), { assets: [picture.asset] });
  const file = writeSaveFile({
    projectText,
    assetFiles: new Map([['assets/a1.png', picture.bytes]]),
  });

  await storage.mergeFromFile(file, AT);

  expect(program.read().assets.map((asset) => asset.hash)).toEqual([picture.hash]);
  expect(await storage.storedAssetHashes()).toEqual(new Set([picture.hash]));
  expect(await storage.listProjects()).toHaveLength(1);
});

test("merging an example brings its pictures along, and keeps this project's title", async () => {
  const { storage, program } = await startWithSwim();
  const picture = await makePicture('a1');
  const exampleText = otherProjectText(program.read(), { assets: [picture.asset] });

  await storage.mergeExample(exampleText, () => Promise.resolve(picture.bytes), AT);

  expect(program.read().assets.map((asset) => asset.hash)).toEqual([picture.hash]);
  expect(program.read().title).toBe('');
  expect(Object.keys(program.read().blocks)).toHaveLength(2);
});

test('the open report shows what the open check found in a merged project', async () => {
  const { storage, program, kernel } = await startWithSwim();
  const report = makeOpenReport(kernel.messages);
  const placeholder = {
    blocks: { p1: { name: 'paint.stamp' } },
    stacks: [{ top: 'p1', x: 0, y: 0 }],
  };

  await storage.mergeExample(
    otherProjectText(program.read(), placeholder),
    () => Promise.resolve(undefined),
    AT,
  );
  await messagesDelivered();

  expect(report.read()).toEqual([{ kind: 'missingPlugin', plugin: 'paint', name: undefined }]);
});
