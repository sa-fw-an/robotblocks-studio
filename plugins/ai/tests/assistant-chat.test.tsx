// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { sentBody, serverAnswers, serverAnswersInTurn } from './fake-server';
import { OFF_PLUGIN, showAsk } from './show-tool';
import { PLUGINS } from './stand-ins';
import { MELODY } from './test-project';

const BOX = 'Ask a question, or say what to make or change';
const PROGRAM = 'async function stack1(mouse) {\n  await mouse.forward(100);\n}';
const BROKEN = 'async function stack1(mouse) {\n  await mouse.fly(100);\n}';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

async function send(text: string) {
  fireEvent.change(screen.getByLabelText(BOX), { target: { value: text } });
  await act(async () => {
    fireEvent.keyDown(screen.getByLabelText(BOX), { key: 'Enter' });
    await Promise.resolve();
  });
}

// Shows Ask as the Helper.
async function showHelper(project = MELODY) {
  const record = await showAsk(project);
  return record;
}

function chatLines(): string[] {
  const log = screen.getByRole('log', { name: 'Your chat with the Helper' });
  // Only the messages themselves, not the items of a list inside one.
  return Array.from(log.children, (line) => line.textContent);
}

test('with the ai feature off, the Helper says why and Send is off', async () => {
  await showAsk(MELODY, { check: { isOn: false, reason: 'noAddress' } });

  expect(screen.getByRole('status').textContent).toBe('off because noAddress');
  expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
});

test('Enter sends the guide, all about the blocks, the project as code and the chat, and the answer shows as text', async () => {
  document.documentElement.lang = 'es';
  const fetchFake = serverAnswersInTurn([{ answer: 'Look at the **repeat** block.' }]);
  await showHelper();

  await send('Why is it so short?');
  await screen.findByText('repeat');

  expect(sentBody(fetchFake)).toEqual({
    guide: 'THE GUIDE',
    plugins: PLUGINS,
    offPlugins: [OFF_PLUGIN],
    language: 'es',
    appActions: [{ name: 'tool.phrase-maker.grid', words: 'Open Phrase maker' }],
    code: 'THE PROJECT AS CODE',
    error: '',
    project: MELODY,
    messages: [{ role: 'learner', text: 'Why is it so short?' }],
  });
  expect(chatLines()).toEqual(['YouWhy is it so short?', 'AILook at the repeat block.']);
});

test("a program the app can't read goes back once with its problem, and the fixed one is shown", async () => {
  const fetchFake = serverAnswersInTurn([
    { answer: 'A square.', code: BROKEN },
    { answer: 'A square, fixed.', code: PROGRAM },
  ]);
  await showHelper();

  await send('Make a square');
  await screen.findByText('A square, fixed.');

  expect(sentBody(fetchFake, 1)).toMatchObject({
    messages: [
      { role: 'learner', text: 'Make a square' },
      { role: 'ai', text: `A square.\n\n\`\`\`js\n${BROKEN}\n\`\`\`` },
      { role: 'learner', isFix: true, text: expect.stringContaining('Line 2: no fly.') as unknown },
    ],
  });
  expect(chatLines()).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Put it in my project' })).toBeDefined();
});

test('a program still unreadable after one more try shows its problem, and no Put button', async () => {
  serverAnswersInTurn([{ answer: 'A square.', code: BROKEN }]);
  await showHelper();

  await send('Make a square');
  await screen.findByText('A square.');

  expect(screen.getByText(/Line 2: no fly\./)).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Put it in my project' })).toBeNull();
});

test('Put it in my project asks where it goes, then puts the program, presses Play and says it is in', async () => {
  serverAnswersInTurn([{ answer: 'A square.', code: PROGRAM }]);
  const record = await showHelper();
  await send('Make a square');
  await screen.findByText('A square.');

  fireEvent.click(screen.getByRole('button', { name: 'Put it in my project' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Replace my stack' }));
    await Promise.resolve();
  });

  expect(record.code.puts).toEqual([{ code: PROGRAM, way: 'replace' }]);
  expect(record.plays).toBe(1);
  expect(screen.getByRole('status').textContent).toBe(
    'The program is in your project and playing. One undo takes it back.',
  );
  expect(screen.getByText('In your project. Undo takes it back.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Put it in my project' })).toBeNull();
});

test('Cancel puts nothing in and offers Put it in my project again', async () => {
  serverAnswersInTurn([{ answer: 'A square.', code: PROGRAM }]);
  const record = await showHelper();
  await send('Make a square');
  await screen.findByText('A square.');

  fireEvent.click(screen.getByRole('button', { name: 'Put it in my project' }));
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(record.code.puts).toEqual([]);
  expect(screen.getByRole('button', { name: 'Put it in my project' })).toBeTruthy();
});

test('a project with no blocks takes the program at once, without asking where', async () => {
  serverAnswersInTurn([{ answer: 'A square.', code: PROGRAM }]);
  const record = await showHelper({ ...MELODY, stacks: [], blocks: {} });
  await send('Make a square');
  await screen.findByText('A square.');

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Put it in my project' }));
    await Promise.resolve();
  });

  expect(record.code.puts).toEqual([{ code: PROGRAM, way: 'replace' }]);
});

test('Show the code shows the program as text', async () => {
  serverAnswersInTurn([{ answer: 'A square.', code: PROGRAM }]);
  await showHelper();
  await send('Make a square');
  await screen.findByText('A square.');

  fireEvent.click(screen.getByRole('button', { name: 'Show the code' }));

  expect(screen.getByLabelText('The program as code').textContent).toBe(PROGRAM);
});

test('a failed ask keeps the message and says why under it, and Edit the message puts it back in the box', async () => {
  serverAnswers({ error: 'provider-busy' }, 502);
  await showAsk(MELODY);

  await send('Make a square');
  await screen.findByText('The AI is busy right now. Wait a minute, then ask again.');
  expect(chatLines()[0]).toBe('YouMake a square');
  fireEvent.click(screen.getByRole('button', { name: 'Edit the message' }));

  expect(chatLines()).toEqual([]);
  expect(screen.getByLabelText(BOX)).toHaveProperty('value', 'Make a square');
});

test('New chat empties the chat', async () => {
  serverAnswersInTurn([{ answer: 'Hello.' }]);
  await showHelper();
  await send('Hi');
  await screen.findByText('Hello.');

  fireEvent.click(screen.getByRole('button', { name: 'New chat' }));

  expect(chatLines()).toEqual([]);
});

test('the Helper asks nothing on opening: the chat stays empty until the learner writes', async () => {
  const fetchFake = serverAnswersInTurn([{}]);

  await showHelper();

  expect(fetchFake).not.toHaveBeenCalled();
  expect(chatLines()).toEqual([]);
});

test('words that offer a change with no program offer Make this change, which asks for it', async () => {
  const fetchFake = serverAnswersInTurn([
    { answer: 'Add a repeat.', canChange: true },
    { answer: 'Here it is.', code: PROGRAM },
  ]);
  await showHelper();
  await send('Why is it short?');
  await screen.findByText('Add a repeat.');

  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Make this change' }));
    await Promise.resolve();
  });
  await screen.findByText('Here it is.');

  expect(sentBody(fetchFake, 1)).toMatchObject({
    messages: [
      { role: 'learner', text: 'Why is it short?' },
      { role: 'ai', text: 'Add a repeat.' },
      { role: 'learner', text: 'Yes, please make that change in my project.' },
    ],
  });
  expect(screen.getByRole('button', { name: 'Put it in my project' })).toBeTruthy();
});

test('checked links show under the words as Learn more; other addresses are dropped', async () => {
  serverAnswersInTurn([
    {
      answer: 'Try a scale.',
      links: [
        { title: 'Music Lab', url: 'https://musiclab.chromeexperiments.com' },
        { title: 'Bad', url: 'javascript:alert(1)' },
      ],
    },
  ]);
  await showHelper();

  await send('Scales?');
  await screen.findByText('Try a scale.');

  const link = screen.getByRole('link', { name: 'Music Lab' });
  expect(link.getAttribute('href')).toBe('https://musiclab.chromeexperiments.com');
  expect(screen.getByText('Learn more')).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Bad' })).toBeNull();
});

test('a program put in the project goes back as the project only, not again in the chat', async () => {
  const fetchFake = serverAnswersInTurn([{ answer: 'A square.', code: PROGRAM }]);
  await showHelper();
  await send('Make a square');
  await screen.findByText('A square.');
  fireEvent.click(screen.getByRole('button', { name: 'Put it in my project' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Add as a new stack' }));
    await Promise.resolve();
  });

  await send('Bigger');
  await screen.findAllByText('A square.');

  expect(sentBody(fetchFake, 1)).toMatchObject({
    messages: [
      { role: 'learner', text: 'Make a square' },
      { role: 'ai', text: 'A square.\n\n(The program is in my project now.)' },
      { role: 'learner', text: 'Bigger' },
    ],
  });
});
