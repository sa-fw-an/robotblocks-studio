// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { sentBody, serverAnswersInTurn } from './fake-server';
import { showAsk } from './show-tool';
import { MELODY } from './test-project';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const WITH_TUNE_BLOCK = { ...MELODY, blocks: { ...MELODY.blocks, t1: { name: 'ai.tune-maker' } } };

function modeButton(): HTMLElement {
  return screen.getByRole('button', { name: /^What Ask does/ });
}

function chosenMode(): string | null | undefined {
  return modeButton().querySelector('.rbs-dropdown-value')?.textContent;
}

// Opens the mode list and picks a mode, as a learner does.
function pickMode(name: string) {
  fireEvent.click(modeButton());
  fireEvent.click(screen.getByRole('option', { name: new RegExp(`^${name}`) }));
}

async function press(name: string) {
  await act(async () => {
    screen.getByRole('button', { name }).click();
    await Promise.resolve();
  });
}

test('Ask opens as the Helper, with its starters, a hint first', async () => {
  serverAnswersInTurn([{}]);
  await showAsk(MELODY);

  const starters = screen.getByRole('group', { name: 'Quick starts' });
  expect(chosenMode()).toBe('Helper');
  expect(
    within(starters)
      .getAllByRole('button')
      .map((button) => button.textContent),
  ).toEqual([
    'Give me a hint',
    'Explain my project',
    'Add a drum beat to my tune',
    'Make my drawing more colorful',
  ]);
});

test("the chosen mode's line shows beside it, and each mode in the list has its own line", async () => {
  await showAsk(MELODY);

  expect(screen.getByText('Ask about your project, or say what to make or change.')).toBeTruthy();
  fireEvent.click(modeButton());
  expect(screen.getByRole('option', { name: /Tune maker/ }).textContent).toContain(
    'Say what tune you want, and I make it as blocks.',
  );
});

test('a tool block opens Ask in its own mode', async () => {
  await showAsk(WITH_TUNE_BLOCK, { openedFrom: 't1' });

  expect(chosenMode()).toBe('Tune maker');
  expect(screen.getByRole('button', { name: 'Make a happy tune' })).toBeTruthy();
});

test('a starter sends its words as a message', async () => {
  const fetchFake = serverAnswersInTurn([{ answer: 'Look at the repeat block.' }]);
  await showAsk(MELODY);

  await press('Give me a hint');
  await screen.findByText('Look at the repeat block.');

  expect(sentBody(fetchFake)).toMatchObject({
    messages: [{ role: 'learner', text: 'Give me a hint' }],
  });
});

test('each mode keeps its own chat, so switching back finds it as it was', async () => {
  serverAnswersInTurn([{ answer: 'Look at the repeat block.' }]);
  await showAsk(MELODY);
  await press('Give me a hint');
  await screen.findByText('Look at the repeat block.');

  pickMode('Reflection');
  expect(screen.queryByText('Look at the repeat block.')).toBeNull();
  pickMode('Helper');

  expect(screen.getByText('Look at the repeat block.')).toBeTruthy();
});

test('New chat empties the chat of the mode shown', async () => {
  serverAnswersInTurn([{ answer: 'Hello.' }]);
  await showAsk(MELODY);
  await press('Give me a hint');
  await screen.findByText('Hello.');

  fireEvent.click(screen.getByRole('button', { name: 'New chat' }));

  expect(screen.queryByText('Hello.')).toBeNull();
});

test('New chat is off while the chat of the mode shown is empty', async () => {
  serverAnswersInTurn([{}]);
  await showAsk(MELODY);

  pickMode('Reflection');

  expect(screen.getByRole('button', { name: 'New chat' }).hasAttribute('disabled')).toBe(true);
});

test('Save the chat saves the chat shown as a text file, and is off while the chat is empty', async () => {
  serverAnswersInTurn([{ answer: 'Look at the repeat block.' }]);
  const saved: string[] = [];
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    if (blob instanceof Blob) void blob.text().then((text) => saved.push(text));
    return 'blob:test';
  });
  vi.spyOn(URL, 'revokeObjectURL').mockReturnValue(undefined);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockReturnValue(undefined);
  await showAsk(MELODY);
  pickMode('Reflection');
  expect(screen.getByRole('button', { name: 'Save the chat' })).toHaveProperty('disabled', true);
  pickMode('Helper');
  await press('Give me a hint');
  await screen.findByText('Look at the repeat block.');

  fireEvent.click(screen.getByRole('button', { name: 'Save the chat' }));

  await vi.waitFor(() => {
    expect(saved).toEqual([`You:\nGive me a hint\n\nAI:\nLook at the repeat block.\n`]);
  });
});

test('a bold block name in an answer shows those blocks in the workspace', async () => {
  serverAnswersInTurn([{ answer: 'Look at the **repeat** block.' }]);
  const record = await showAsk(MELODY);
  await press('Give me a hint');

  fireEvent.click(await screen.findByRole('button', { name: 'repeat' }));

  expect(record.shownBlocks).toEqual(['r1']);
});

test('a bold word that names no block stays plain bold words', async () => {
  serverAnswersInTurn([{ answer: 'That is **great**.' }]);
  await showAsk(MELODY);
  await press('Give me a hint');

  await screen.findByText('great');

  expect(screen.queryByRole('button', { name: 'great' })).toBeNull();
});

test('with the ai feature off, Ask says why and its starters and Send are off', async () => {
  await showAsk(MELODY, { check: { isOn: false, reason: 'noAddress' } });

  expect(screen.getByRole('status').textContent).toBe('off because noAddress');
  expect(screen.getByRole('button', { name: 'Give me a hint' })).toHaveProperty('disabled', true);
  expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
});

test('the first time Ask opens, a notice says to write nothing private, and X closes it for good', async () => {
  localStorage.clear();
  serverAnswersInTurn([{}, {}]);
  await showAsk(MELODY, { keepsNotice: true });
  const notice = screen.getByRole('dialog', { name: 'Before you ask' });
  expect(notice.textContent).toContain("go to an AI company. Don't write your name");

  fireEvent.click(within(notice).getByRole('button', { name: 'Close' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  // The question box takes the focus, so the person can type at once.
  expect(document.activeElement).toBe(screen.getByRole('textbox'));

  cleanup();
  await showAsk(MELODY, { keepsNotice: true });
  expect(screen.queryByRole('dialog')).toBeNull();
});
