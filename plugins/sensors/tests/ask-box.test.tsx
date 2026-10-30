// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { AskBox } from '../ask-box';
import { findSensorState } from '../sensor-state';
import { startSensors } from './start-sensors';

afterEach(cleanup);

async function showAskBox() {
  const world = await startSensors();
  await world.prepare(false);
  render(<AskBox api={world.api} />);
  return { ...world, state: findSensorState(world.api) };
}

test('nothing shows until a block asks', async () => {
  await showAskBox();

  expect(screen.queryByRole('dialog')).toBeNull();
});

test('a question shows with a labelled box that takes the focus', async () => {
  const world = await showAskBox();

  act(() => {
    world.sensors.ask('What is your name?');
  });

  const box = screen.getByRole('textbox', { name: 'What is your name?' });
  expect(document.activeElement).toBe(box);
  expect(screen.getByRole('dialog', { name: 'sensors.ask-box.label' })).toBeDefined();
});

test('an empty question shows the plain words for typing an answer', async () => {
  const world = await showAskBox();

  act(() => {
    world.sensors.ask('');
  });

  expect(screen.getByRole('textbox', { name: 'sensors.ask-box.question' })).toBeDefined();
});

test('pressing OK gives the typed answer to the block and hides the box', async () => {
  const world = await showAskBox();
  let questionId = 0;
  act(() => {
    questionId = world.sensors.ask('Age?');
  });

  fireEvent.change(screen.getByRole('textbox'), { target: { value: '9' } });
  fireEvent.click(screen.getByRole('button', { name: 'sensors.ask-box.ok' }));

  expect(world.sensors.answerOf(questionId)).toBe('9');
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('Escape cancels the question with an empty answer and hides the dialog', async () => {
  const world = await showAskBox();
  let questionId = 0;
  act(() => {
    questionId = world.sensors.ask('Age?');
  });

  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });

  expect(world.sensors.answerOf(questionId)).toBe('');
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('the next waiting question shows with an empty box', async () => {
  const world = await showAskBox();
  act(() => {
    world.sensors.ask('First?');
    world.sensors.ask('Second?');
  });

  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'one' } });
  fireEvent.submit(screen.getByRole('dialog'));

  const box = screen.getByRole('textbox', { name: 'Second?' });
  expect(box).toHaveProperty('value', '');
});
