// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { sentBody, serverAnswersInTurn, serverStaysSilent } from './fake-server';
import { showAsk } from './show-tool';
import type { AskOptions } from './show-tool';
import { MELODY } from './test-project';

const CODE = 'async function stack1(mouse) {}';
const DONE = { answer: 'Done.', isAdded: false, actions: [] };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function pickMode(name: string) {
  fireEvent.click(screen.getByRole('button', { name: /^What Ask does/ }));
  fireEvent.click(screen.getByRole('option', { name: new RegExp(`^${name}`) }));
}

async function showBuilder(options: AskOptions = {}) {
  const record = await showAsk(MELODY, options);
  pickMode('Builder');
  return record;
}

async function wish(text: string) {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: text } });
  await act(async () => {
    screen.getByRole('button', { name: 'Send' }).click();
    await Promise.resolve();
  });
}

test('"clear my space" empties the workspace in one edit step, and says so', async () => {
  serverAnswersInTurn([{ ...DONE, actions: ['clear'] }]);
  const record = await showBuilder();

  await wish('Clear my space');

  expect(await screen.findByText('Cleared the workspace')).toBeTruthy();
  expect(record.edits).toEqual(['ai.edits.clear']);
});

test('a program goes in the project and plays, with no button to press', async () => {
  const fetchFake = serverAnswersInTurn([{ ...DONE, code: CODE }]);
  const record = await showBuilder();

  await wish('Make a song');
  await screen.findByText('Playing');

  expect(record.code.puts).toEqual([{ code: CODE, way: 'replace' }]);
  expect(record.plays).toBe(1);
  expect(sentBody(fetchFake)).toMatchObject({
    appActions: [{ name: 'tool.phrase-maker.grid', words: 'Open Phrase maker' }],
  });
});

test('a program that is only new stacks goes beside the blocks', async () => {
  serverAnswersInTurn([{ ...DONE, code: CODE, isAdded: true }]);
  const record = await showBuilder();

  await wish('Add drums');
  await screen.findByText('Added new blocks');

  expect(record.code.puts).toEqual([{ code: CODE, way: 'add' }]);
});

test('a program with a mistake goes back to the AI with the problem, and only the fixed one goes in', async () => {
  const fetchFake = serverAnswersInTurn([
    { ...DONE, code: 'fly' },
    { ...DONE, code: CODE },
  ]);
  const record = await showBuilder();

  await wish('Make a song');
  await screen.findByText('Playing');

  expect(record.code.puts).toEqual([{ code: CODE, way: 'replace' }]);
  expect(JSON.stringify(sentBody(fetchFake, 1))).toContain('Line 2: no fly.');
});

test('a program that fails when it is tried goes back too, before the learner sees it', async () => {
  const fetchFake = serverAnswersInTurn([{ ...DONE, code: CODE }]);
  await showBuilder({ failuresWhenTried: 1 });

  await wish('Make a song');
  await screen.findByText('Playing');

  expect(fetchFake).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(sentBody(fetchFake, 1))).toContain('emptySlot');
});

test('after three tries that can’t be read, nothing goes in, and it says why', async () => {
  const fetchFake = serverAnswersInTurn([{ ...DONE, code: 'fly' }]);
  const record = await showBuilder();

  await wish('Make a song');
  await screen.findByText(/Line 2: no fly\./);

  expect(fetchFake).toHaveBeenCalledTimes(3);
  expect(record.code.puts).toEqual([]);
});

test('the Builder uses the app itself, like opening a tool, and takes the last change back', async () => {
  serverAnswersInTurn([{ ...DONE, actions: ['undo', 'tool.phrase-maker.grid'] }]);
  const record = await showBuilder();

  await wish('Undo that and open the phrase maker');
  await screen.findByText('Done: Open Phrase maker');

  expect(record.actions).toEqual(['undo', 'tool.phrase-maker.grid']);
});

test('Stop while the Builder does its steps skips the rest, and the chat still says what it did', async () => {
  serverAnswersInTurn([{ ...DONE, actions: ['tool.phrase-maker.grid', 'play'] }]);
  const pressStop = async () => {
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Stop the answer' }));
      await Promise.resolve();
    });
  };
  const record = await showBuilder({ duringAction: pressStop });

  await wish('Open the phrase maker and play');

  expect(await screen.findByText('Done: Open Phrase maker')).toBeTruthy();
  expect(record.plays).toBe(0);
  expect(screen.queryByText('You stopped this answer.')).toBeNull();
});

test('an app action that breaks ends the thinking, and the message can be sent again', async () => {
  serverAnswersInTurn([{ ...DONE, actions: ['tool.phrase-maker.grid'] }]);
  await showBuilder({ duringAction: () => Promise.reject(new Error('storage is full')) });

  await wish('Open the phrase maker');

  expect(await screen.findByRole('button', { name: 'Try again' })).toBeTruthy();
});

test('blocks changed while the AI worked are left alone', async () => {
  const record = await showBuilder();
  vi.stubGlobal('fetch', () => {
    record.changeBlocks();
    return Promise.resolve(Response.json({ ...DONE, code: CODE }));
  });

  await wish('Make a song');
  await screen.findByText(/changed/);

  expect(record.code.puts).toEqual([]);
});

test('a project opened while the AI worked keeps its title', async () => {
  const record = await showBuilder();
  vi.stubGlobal('fetch', () => {
    record.openAnother();
    return Promise.resolve(Response.json({ ...DONE, title: 'Rain' }));
  });

  await wish('Call this Rain');
  await screen.findByText(/changed/);

  expect(record.actions).toEqual([]);
});

test('when another mode can’t do it, one button sends the same words to the Builder', async () => {
  const fetchFake = serverAnswersInTurn([
    { answer: 'The Builder can do that.', needsBuilder: true },
    { ...DONE, actions: ['clear'] },
  ]);
  const record = await showAsk(MELODY);
  pickMode('Tune maker');

  await wish('Clear my space');
  fireEvent.click(await screen.findByRole('button', { name: 'Let the Builder do it' }));
  await screen.findByText('Cleared the workspace');

  expect(record.edits).toEqual(['ai.edits.clear']);
  expect(document.activeElement).not.toBe(document.body);
  expect(sentBody(fetchFake, 1)).toMatchObject({
    messages: [{ role: 'learner', text: 'Clear my space' }],
  });
});

test('a wish sent on while the Builder works waits in its box, under what is typed there, so only one job runs', async () => {
  const fetchFake = serverStaysSilent();
  await showBuilder();
  await wish('Make a song');
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Add a cat' } });
  pickMode('Tune maker');
  fetchFake.mockResolvedValueOnce(
    Response.json({ answer: 'Ask the Builder.', needsBuilder: true }),
  );
  await wish('Clear my space');

  fireEvent.click(await screen.findByRole('button', { name: 'Let the Builder do it' }));

  expect(screen.getByRole('textbox')).toHaveProperty('value', 'Add a cat\nClear my space');
  expect(fetchFake).toHaveBeenCalledTimes(2);
});

test('words put under what is typed in the box stop at the 2,000 characters the server takes', async () => {
  const fetchFake = serverStaysSilent();
  await showBuilder();
  await wish('Make a song');
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'a'.repeat(1_500) } });
  pickMode('Tune maker');
  fetchFake.mockResolvedValueOnce(
    Response.json({ answer: 'Ask the Builder.', needsBuilder: true }),
  );
  await wish('b'.repeat(600));

  fireEvent.click(await screen.findByRole('button', { name: 'Let the Builder do it' }));

  expect(screen.getByRole('textbox')).toHaveProperty(
    'value',
    `${'a'.repeat(1_500)}\n${'b'.repeat(499)}`,
  );
});
