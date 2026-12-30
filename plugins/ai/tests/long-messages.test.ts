// @vitest-environment happy-dom
import { makeBaseStandIns } from '@rbs/kernel';
import { afterEach, expect, test, vi } from 'vitest';
import { chatBody, fixRequest } from '../ask-assistant';
import { askTune } from '../ask-tune';
import { sentBody, serverAnswers } from './fake-server';
import { startAi } from './stand-ins';
import { MELODY } from './test-project';

afterEach(() => {
  vi.unstubAllGlobals();
});

test('a program too long for the server is left out of the chat, so the model never takes half of it for a whole one', async () => {
  const base = makeBaseStandIns();
  base.program = { ...base.program, read: () => MELODY };
  base.actions = { ...base.actions, list: () => [], listOffPlugins: () => [] };
  const kernel = await startAi({ base });

  const body = chatBody(kernel.apiFor('ai'), [
    { role: 'learner', text: 'Make a long song' },
    { role: 'ai', text: 'Here it is.', code: 'x'.repeat(13_000) },
    { role: 'learner', text: 'Make it faster' },
  ]);

  expect(body.messages).toEqual([
    { role: 'learner', text: 'Make a long song' },
    { role: 'ai', text: 'Here it is.\n\n(The program is too long to send again.)' },
    { role: 'learner', text: 'Make it faster' },
  ]);
});

test('a tune too long for the server is left out of the chat too', async () => {
  const kernel = await startAi();
  const fetchFake = serverAnswers({ abc: 'K:C\nC', answer: 'Slower.' });

  await askTune(
    kernel.apiFor('ai'),
    [
      { role: 'learner', text: 'A long tune' },
      { role: 'ai', text: 'Here it is.', abc: 'C'.repeat(6_000) },
      { role: 'learner', text: 'Slower' },
    ],
    new AbortController().signal,
  );

  expect(sentBody(fetchFake)).toMatchObject({
    messages: [{}, { text: 'Here it is.\n\n(The tune is too long to send again.)' }, {}],
  });
});

test('a problem that quotes a very long word is cut, never in the middle of an emoji, so the server takes the ask for a fix', () => {
  const { text } = fixRequest(`z${'🎵'.repeat(1_500)}`);

  expect(text.length).toBeLessThanOrEqual(2_000);
  expect(text).toContain('🎵 Write the whole program again');
});
