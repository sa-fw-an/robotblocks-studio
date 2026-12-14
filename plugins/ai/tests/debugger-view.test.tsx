// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { sentBody, serverAnswers } from './fake-server';
import { DebuggerView } from '../tools/debugger-view';
import { showTool } from './show-tool';
import { MELODY } from './test-project';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('with the ai feature off, the debugger says why and its button is off', async () => {
  await showTool(DebuggerView, MELODY, { isOn: false, reason: 'noAddress' });

  expect(screen.getByRole('status').textContent).toBe('off because noAddress');
  expect(screen.getByRole('button', { name: 'Ask for a hint' })).toHaveProperty('disabled', true);
});

test('asking sends the program outline and the question, and shows the hint as text', async () => {
  const fetchFake = serverAnswers({ answer: 'Look at the **repeat** block.\n- How many times?' });
  await showTool(DebuggerView, MELODY);

  fireEvent.change(screen.getByLabelText('What do you want to know?'), {
    target: { value: 'Why is it so short?' },
  });
  await act(async () => {
    screen.getByRole('button', { name: 'Ask for a hint' }).click();
    await Promise.resolve();
  });

  await screen.findByText('repeat');
  const body = sentBody(fetchFake);
  expect(body).toMatchObject({ question: 'Why is it so short?', error: '' });
  expect(JSON.stringify(body)).toContain('logic.repeat');
  expect(screen.getByRole('status').textContent).toBe(
    'Here is a hint. Try it, then press Play again.',
  );
  expect(screen.getByRole('listitem').textContent).toBe('How many times?');
});
