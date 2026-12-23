import { expect, test } from 'vitest';
import { FakeFailure, runBlockToEnd } from '../../../base/kernel/tests/run-block';
import dictionary from '../blocks/dictionary';
import get from '../blocks/get';
import saveDictionary from '../blocks/save-dictionary';
import set from '../blocks/set';
import setDictionary from '../blocks/set-dictionary';
import showDictionary from '../blocks/show-dictionary';
import { makeFakeCtx, makeFakeRun } from './fake-ctx';

test('set value keeps a value under a key, and get value gives it back', () => {
  const ctx = makeFakeCtx(makeFakeRun());

  runBlockToEnd(set, ctx, { name: 'Notes', key: 'first', value: 'sol' });

  expect(runBlockToEnd(get, ctx, { name: 'Notes', key: 'first' })).toBe('sol');
});

test('dictionaries are shared by name between stacks, like variables, whatever the case', () => {
  const run = makeFakeRun();
  runBlockToEnd(set, makeFakeCtx(run, 's1'), { name: 'Notes', key: 'first', value: 4 });

  expect(runBlockToEnd(get, makeFakeCtx(run, 's2'), { name: ' notes ', key: 'first' })).toBe(4);
});

test('dictionary names match whatever spaces sit between their words', () => {
  const run = makeFakeRun();
  runBlockToEnd(set, makeFakeCtx(run), { name: 'my  notes', key: 'first', value: 4 });

  expect(runBlockToEnd(get, makeFakeCtx(run), { name: 'my\u00a0notes', key: 'first' })).toBe(4);
});

test('get value gives 0 for a missing dictionary or key', () => {
  const ctx = makeFakeCtx(makeFakeRun());
  runBlockToEnd(set, ctx, { name: 'Notes', key: 'first', value: 4 });

  expect(runBlockToEnd(get, ctx, { name: 'Other', key: 'first' })).toBe(0);
  expect(runBlockToEnd(get, ctx, { name: 'Notes', key: 'second' })).toBe(0);
  expect(runBlockToEnd(get, ctx, { name: 'Notes', key: 'toString' })).toBe(0);
});

test('the dictionary block gives the whole dictionary as JSON text, and {} for a new one', () => {
  const ctx = makeFakeCtx(makeFakeRun());
  runBlockToEnd(set, ctx, { name: 'Notes', key: 'a', value: 1 });

  expect(runBlockToEnd(dictionary, ctx, { name: 'Notes' })).toBe('{"a":1}');
  expect(runBlockToEnd(dictionary, ctx, { name: 'Empty' })).toBe('{}');
});

test('show dictionary prints the whole dictionary', () => {
  const run = makeFakeRun();
  const ctx = makeFakeCtx(run);
  runBlockToEnd(set, ctx, { name: 'Notes', key: 'a', value: 1 });

  runBlockToEnd(showDictionary, ctx, { name: 'Notes' });

  expect(run.printed).toEqual(['{"a":1}']);
});

test('save dictionary saves the dictionary as JSON under the file name', () => {
  const run = makeFakeRun();
  const ctx = makeFakeCtx(run);
  runBlockToEnd(set, ctx, { name: 'Notes', key: 'a', value: 1 });

  runBlockToEnd(saveDictionary, ctx, { name: 'Notes', file: 'notes.json' });

  expect(run.saved).toEqual([{ fileName: 'notes.json', text: '{"a":1}' }]);
});

test('set dictionary fills a dictionary from text in curly brackets', () => {
  const ctx = makeFakeCtx(makeFakeRun());

  runBlockToEnd(setDictionary, ctx, { name: 'Notes', dictionary: '{"a": 1, "b": "mi"}' });

  expect(runBlockToEnd(get, ctx, { name: 'Notes', key: 'b' })).toBe('mi');
});

test('set dictionary fails kindly when the text is not a dictionary', () => {
  const ctx = makeFakeCtx(makeFakeRun());

  expect(() => runBlockToEnd(setDictionary, ctx, { name: 'Notes', dictionary: '[1]' })).toThrow(
    new FakeFailure('notADictionary'),
  );
});

test('a name or key JavaScript keeps for itself fails kindly', () => {
  const ctx = makeFakeCtx(makeFakeRun());

  expect(() => runBlockToEnd(set, ctx, { name: 'Notes', key: '__proto__', value: 1 })).toThrow(
    new FakeFailure('reservedName'),
  );
  expect(() => runBlockToEnd(set, ctx, { name: '__proto__', key: 'a', value: 1 })).toThrow(
    new FakeFailure('reservedName'),
  );
});

test('a dictionary called constructor is a dictionary like any other', () => {
  const ctx = makeFakeCtx(makeFakeRun());

  runBlockToEnd(set, ctx, { name: 'constructor', key: 'a', value: 1 });

  expect(runBlockToEnd(dictionary, ctx, { name: 'constructor' })).toBe('{"a":1}');
  expect(Object.hasOwn(Object, 'a')).toBe(false);
});
