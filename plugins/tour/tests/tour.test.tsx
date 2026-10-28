// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { isPlainObject } from '@rbs/plugin-api';
import type { PlainValue } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { TourButton } from '../tour-button';

const SHOWN_BOX = { x: 10, y: 10, width: 200, height: 100 };
// happy-dom's page is 1024 × 768, so this box is past its end.
const OFF_SCREEN_BOX = { x: 2000, y: 10, width: 200, height: 100 };

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

// The English words for a full key like `tour.steps.play`, as the App would find them.
function findEnglish(fullKey: string): string {
  let words: PlainValue | undefined = english;
  for (const part of fullKey.split('.').slice(1)) {
    words = isPlainObject(words) ? words[part] : undefined;
  }
  return typeof words === 'string' ? words : fullKey;
}

// happy-dom draws nothing, so each target says where it would be.
function addTarget(name: string, box: typeof SHOWN_BOX, isHidden = false): void {
  const element = document.createElement('div');
  element.dataset.rbsTarget = name;
  element.hidden = isHidden;
  element.getBoundingClientRect = () => DOMRect.fromRect(box);
  document.body.append(element);
}

async function showTourButton() {
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: { ...makeBaseStandIns(), findText: findEnglish },
    reportError: (error) => {
      throw error;
    },
  });
  render(<TourButton api={kernel.apiFor(info.name)} />);
  return kernel;
}

function startButton(): HTMLElement {
  return screen.getByRole('button', { name: english.start });
}

// Reads each step's words, pressing Next until the last step, which says Done.
function readAllSteps(): string[] {
  const words = [screen.getByRole('dialog').textContent];
  while (screen.queryByRole('button', { name: english.next }) !== null) {
    fireEvent.click(screen.getByRole('button', { name: english.next }));
    words.push(screen.getByRole('dialog').textContent);
  }
  return words;
}

test('"the tour plugin runs and skips hidden targets": missing, hidden and off-screen parts are left out', async () => {
  addTarget('palette.bar', SHOWN_BOX);
  addTarget('workspace', SHOWN_BOX);
  addTarget('run.controls', SHOWN_BOX, true);
  addTarget('stage', OFF_SCREEN_BOX);
  await showTourButton();

  fireEvent.click(startButton());
  const steps = readAllSteps();

  expect(steps).toEqual([
    expect.stringContaining(`Step 1 of 2${english.steps.palettes}`),
    expect.stringContaining(`Step 2 of 2${english.steps.workspace}`),
  ]);
});

test('the tour starts by itself once the user has answered the welcome', async () => {
  addTarget('workspace', SHOWN_BOX);
  const kernel = await showTourButton();

  // Messages arrive a moment after they are sent (03 §7).
  await act(async () => {
    kernel.messages.send('app.welcomed', {});
    await Promise.resolve();
  });

  expect(screen.getByRole('dialog', { name: english.title })).toBeTruthy();
});

test('"Start the guided tour" in Settings starts the tour again', async () => {
  addTarget('workspace', SHOWN_BOX);
  const kernel = await showTourButton();
  const action = kernel.registry.settingsActions.get('tour.start');

  act(() => {
    action?.act(kernel.apiFor(info.name));
  });

  expect(action?.label).toBe('tour.start');
  expect(screen.getByRole('dialog', { name: english.title })).toBeTruthy();
});

test('the tour card takes focus, and Escape ends it with focus back on the tour button', async () => {
  addTarget('workspace', SHOWN_BOX);
  await showTourButton();
  fireEvent.click(startButton());
  const card = screen.getByRole('dialog', { name: english.title });
  expect(document.activeElement).toBe(card);

  fireEvent.keyDown(card, { key: 'Escape' });

  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.activeElement).toBe(startButton());
});

test('Skip ends the tour before its last step', async () => {
  addTarget('palette.bar', SHOWN_BOX);
  addTarget('workspace', SHOWN_BOX);
  await showTourButton();
  fireEvent.click(startButton());

  fireEvent.click(screen.getByRole('button', { name: english.skip }));

  expect(screen.queryByRole('dialog')).toBeNull();
});

test('Back goes to the step before', async () => {
  addTarget('palette.bar', SHOWN_BOX);
  addTarget('workspace', SHOWN_BOX);
  await showTourButton();
  fireEvent.click(startButton());
  fireEvent.click(screen.getByRole('button', { name: english.next }));

  fireEvent.click(screen.getByRole('button', { name: english.back }));

  expect(screen.getByRole('dialog').textContent).toContain(english.steps.palettes);
});

test('the first step has no Back, so every button there does something', async () => {
  addTarget('palette.bar', SHOWN_BOX);
  addTarget('workspace', SHOWN_BOX);
  await showTourButton();

  fireEvent.click(startButton());

  expect(screen.queryByRole('button', { name: english.back })).toBeNull();
});

test('with nothing to point at, the tour does not start', async () => {
  addTarget('workspace', SHOWN_BOX, true);
  await showTourButton();

  fireEvent.click(startButton());

  expect(screen.queryByRole('dialog')).toBeNull();
});
