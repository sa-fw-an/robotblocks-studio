// @vitest-environment happy-dom
import { strToU8, zipSync } from 'fflate';
import { expect, test } from 'vitest';
import { ProjectFileError } from '@rbs/program';
import type { ChooseForSameProject } from '../src/storage/index';
import { startStorage } from './storage-base';

const keepBoth: ChooseForSameProject = () => Promise.resolve('keepBoth');
const MEGABYTE = 1024 * 1024;

async function importProblem(backup: Uint8Array): Promise<string | undefined> {
  const { storage } = await startStorage();
  try {
    await storage.importBackup(backup, keepBoth);
  } catch (error) {
    if (error instanceof ProjectFileError) return error.problem;
    throw error;
  }
  return undefined;
}

// Writes a bigger size into the zip's list of entries, as a "zip bomb" would claim.
function claimEverySize(zip: Uint8Array, claimedBytes: number): Uint8Array {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const CENTRAL_ENTRY = 0x02014b50;
  const SIZE_OFFSET = 24;
  for (let offset = 0; offset < zip.length - 4; offset++) {
    if (view.getUint32(offset, true) === CENTRAL_ENTRY) {
      view.setUint32(offset + SIZE_OFFSET, claimedBytes, true);
    }
  }
  return zip;
}

test('a backup with more than 1000 entries is refused before unpacking', async () => {
  const entries: Record<string, Uint8Array> = {};
  for (let i = 0; i <= 1000; i++) entries[`projects/p${i}.rbs`] = strToU8('{}');

  expect(await importProblem(zipSync(entries))).toBe('tooManyFiles');
});

test('a backup that would unpack to more than 500 MB is refused before unpacking', async () => {
  const entries: Record<string, [Uint8Array, { level: 0 }]> = {};
  for (let i = 0; i < 5; i++) entries[`projects/p${i}.rbs`] = [strToU8('{}'), { level: 0 }];

  expect(await importProblem(claimEverySize(zipSync(entries), 110 * MEGABYTE))).toBe(
    'backupTooBig',
  );
});
