// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { DebuggerView } from '../tools/debugger-view';
import { sentBody, serverAnswers, serverAnswersInTurn } from './fake-server';
import { showTool } from './show-tool';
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

function chatLines(): string[] {
  const log = screen.getByRole('log', { name: 'Your chat with the AI Debugger' });
  // Only the messages themselves, not the items of a list inside one.
  return Array.from(log.children, (line) => line.textContent);
}

test('with the ai feature off, the debugger says why and Send is off', async () => {
  await showTool(DebuggerView, MELODY, { isOn: false, reason: 'noAddress' });

  expect(screen.getByRole('status').textContent).toBe('off because noAddress');
  expect(screen.getByRole('button', { name: 'Send' })).toHaveProperty('disabled', true);
});

test('Enter sends the guide, the project as code and the chat, and the answer shows as text', async () => {
  const fetchFake = serverAnswers({ answer: 'Look at the **repeat** block.' });
  await showTool(DebuggerView, MELODY);

  await send('Why is it so short?');
  await screen.findByText('repeat');

  expect(sentBody(fetchFake)).toEqual({
    guide: 'THE GUIDE',
    code: 'THE PROJECT AS CODE',
    error: '',
    messages: [{ role: 'learner', text: 'Why is it so short?' }],
  });
  expect(chatLines()).toEqual(['YouWhy is it so short?', 'AILook at the repeat block.']);
});

test("a program the app can't read goes back once with its problem, and the fixed one is shown", async () => {
  const fetchFake = serverAnswersInTurn([
    { answer: 'A square.', code: BROKEN },
    { answer: 'A square, fixed.', code: PROGRAM },
  ]);
  await showTool(DebuggerView, MELODY);

  await send('Make a square');
  await screen.findByText('A square, fixed.');

  expect(sentBody(fetchFake, 1)).toMatchObject({
    messages: [
      { role: 'learner', text: 'Make a square' },
      { role: 'ai', text: `A square.\n\n\`\`\`js\n${BROKEN}\n\`\`\`` },
      { role: 'learner', text: expect.stringContaining('Line 2: no fly.') as unknown },
    ],
  });
  expect(chatLines()).toHaveLength(2);
  expect(screen.getByRole('button', { name: 'Put it in my project' })).toBeDefined();
});

test('a program still unreadable after one more try shows its problem, and no Put button', async () => {
  serverAnswers({ answer: 'A square.', code: BROKEN });
  await showTool(DebuggerView, MELODY);

  await send('Make a square');
  await screen.findByText('A square.');

  expect(screen.getByText(/Line 2: no fly\./)).toBeDefined();
  expect(screen.queryByRole('button', { name: 'Put it in my project' })).toBeNull();
});

test('Put it in my project asks Replace or Add, then puts the program and presses Play', async () => {
  serverAnswers({ answer: 'A square.', code: PROGRAM });
  const record = await showTool(DebuggerView, MELODY);
  await send('Make a square');
  await screen.findByText('A square.');

  fireEvent.click(screen.getByRole('button', { name: 'Put it in my project' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Replace my blocks' }));
    await Promise.resolve();
  });

  expect(record.code.puts).toEqual([{ code: PROGRAM, way: 'replace' }]);
  expect(record.plays).toBe(1);
  expect(screen.getByRole('status').textContent).toBe(
    'The program is in your project and playing. One undo takes it back.',
  );
});

test('Show the code shows the program as text', async () => {
  serverAnswers({ answer: 'A square.', code: PROGRAM });
  await showTool(DebuggerView, MELODY);
  await send('Make a square');
  await screen.findByText('A square.');

  fireEvent.click(screen.getByRole('button', { name: 'Show the code' }));

  expect(screen.getByLabelText('The program as code').textContent).toBe(PROGRAM);
});

test('a failed ask leaves the chat as it was and gives the words back to the box', async () => {
  serverAnswers({ error: 'provider-busy' }, 502);
  await showTool(DebuggerView, MELODY);

  await send('Make a square');
  await screen.findByText('The AI is busy right now. Wait a minute, then ask again.');

  expect(chatLines()).toEqual([]);
  expect(screen.getByLabelText(BOX)).toHaveProperty('value', 'Make a square');
});

test('New chat empties the chat', async () => {
  serverAnswers({ answer: 'Hello.' });
  await showTool(DebuggerView, MELODY);
  await send('Hi');
  await screen.findByText('Hello.');

  fireEvent.click(screen.getByRole('button', { name: 'New chat' }));

  expect(chatLines()).toEqual([]);
});

test('a program put in the project goes back as the project only, not again in the chat', async () => {
  const fetchFake = serverAnswers({ answer: 'A square.', code: PROGRAM });
  await showTool(DebuggerView, MELODY);
  await send('Make a square');
  await screen.findByText('A square.');
  fireEvent.click(screen.getByRole('button', { name: 'Put it in my project' }));
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Add beside them' }));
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
