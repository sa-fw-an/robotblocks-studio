import { strFromU8, strToU8, zipSync } from 'fflate';
import { expect, test } from 'vitest';
import { createProgram, ProjectFileError, readSaveFile, writeSaveFile } from '../src/index';
import type { ProjectFileProblem } from '../src/index';
import { makeProject, makeSetup } from './test-setup';

const BELL_BYTES = new Uint8Array([82, 73, 70, 70, 1, 2, 3]);
const MEGABYTE = 1024 * 1024;

function makeProgramWithBell() {
  const { setup } = makeSetup();
  const project = makeProject({ b1: { name: 'logic.print', slots: { words: 'ring' } } }, [
    { top: 'b1', x: 0, y: 0 },
  ]);
  const bell = {
    id: 'a1',
    name: 'bell.wav',
    type: 'audio/wav',
    size: 7,
    hash: 'abc',
    file: 'assets/a1.wav',
  };
  return createProgram(setup, { ...project, assets: [bell] });
}

function problemOf(read: () => unknown): ProjectFileProblem | undefined {
  try {
    read();
  } catch (error) {
    if (error instanceof ProjectFileError) return error.problem;
    throw error;
  }
  return undefined;
}

test('a project saved and opened again is the same, byte for byte', () => {
  const program = makeProgramWithBell();
  const assetFiles = new Map([['assets/a1.wav', BELL_BYTES]]);
  const firstFile = writeSaveFile({ projectText: program.save(), assetFiles });

  const opened = readSaveFile(firstFile);
  const reopened = makeProgramWithBell();
  reopened.open(opened.projectText);
  const secondFile = writeSaveFile({ projectText: reopened.save(), assetFiles: opened.assetFiles });

  expect(opened.assetFiles).toEqual(assetFiles);
  expect(secondFile).toEqual(firstFile);
});

test('a bare project.json with no zip around it opens too', () => {
  const text = makeProgramWithBell().save();

  expect(readSaveFile(strToU8(text))).toEqual({ projectText: text, assetFiles: new Map() });
});

test('a file that is neither a zip nor text is not a project', () => {
  expect(problemOf(() => readSaveFile(new Uint8Array([0xff, 0xfe, 0x00])))).toBe('notAProject');
});

test('a zip without project.json is not a project', () => {
  const zip = zipSync({ 'readme.txt': strToU8('hello') });

  expect(problemOf(() => readSaveFile(zip))).toBe('notAProject');
});

test('a broken zip is damaged', () => {
  expect(problemOf(() => readSaveFile(new Uint8Array([0x50, 0x4b, 1, 2, 3])))).toBe('damaged');
});

test('a zip whose packed data is broken is damaged', () => {
  const zip = zipSync({ 'project.json': strToU8('{"format": 1}'.repeat(50)) });
  const dataStart = 30 + 'project.json'.length;
  zip.fill(0xff, dataStart, dataStart + 4);

  expect(problemOf(() => readSaveFile(zip))).toBe('damaged');
});

test.each(['../evil.wav', '/evil.wav', 'assets\\evil.wav'])(
  'a zip with the path %s, which could leave its folder, is refused before unpacking',
  (path) => {
    const zip = zipSync({ 'project.json': strToU8('{}'), [path]: BELL_BYTES });

    expect(problemOf(() => readSaveFile(zip))).toBe('badPath');
  },
);

test('a zip with more than 1000 entries is refused', () => {
  const entries: Record<string, Uint8Array> = { 'project.json': strToU8('{}') };
  for (let i = 0; i < 1000; i++) entries[`assets/a${i}.wav`] = BELL_BYTES;

  expect(problemOf(() => readSaveFile(zipSync(entries)))).toBe('tooManyFiles');
});

test('an asset over 20 MB is refused', () => {
  const zip = zipSync({
    'project.json': strToU8('{}'),
    'assets/big.wav': new Uint8Array(20 * MEGABYTE + 1),
  });

  expect(problemOf(() => readSaveFile(zip))).toBe('assetTooBig');
});

// Writes another size into the zip's list for the files with this ending, as a file made to fool the checks would.
function claimSize(zip: Uint8Array, ending: string, claimedBytes: number): Uint8Array {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const CENTRAL_ENTRY = 0x02014b50;
  const SIZE_OFFSET = 24;
  const PATH_LENGTH_OFFSET = 28;
  const PATH_OFFSET = 46;
  for (let offset = 0; offset < zip.length - 4; offset++) {
    if (view.getUint32(offset, true) !== CENTRAL_ENTRY) continue;
    const pathStart = offset + PATH_OFFSET;
    const pathEnd = pathStart + view.getUint16(offset + PATH_LENGTH_OFFSET, true);
    if (strFromU8(zip.subarray(pathStart, pathEnd)).endsWith(ending)) {
      view.setUint32(offset + SIZE_OFFSET, claimedBytes, true);
    }
  }
  return zip;
}

test('an asset over 20 MB is refused even when the zip claims it is small', () => {
  const zip = zipSync({
    'project.json': strToU8('{}'),
    'assets/big.wav': [new Uint8Array(20 * MEGABYTE + 1), { level: 0 }],
  });

  expect(problemOf(() => readSaveFile(claimSize(zip, 'big.wav', 10)))).toBe('assetTooBig');
});

test('assets of over 100 MB together are refused', () => {
  const zip = zipSync({
    'project.json': strToU8('{}'),
    ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((count) => [`assets/a${count}.wav`, BELL_BYTES])),
  });

  expect(problemOf(() => readSaveFile(claimSize(zip, '.wav', 18 * MEGABYTE)))).toBe('assetsTooBig');
});

test('a bare project.json over 20 MB is refused', () => {
  const text = new Uint8Array(20 * MEGABYTE + 1).fill(0x20);

  expect(problemOf(() => readSaveFile(text))).toBe('projectTooBig');
});
