import { act, render, screen } from '@testing-library/react';
import { makeBaseStandIns, startPlugins } from '@rbs/kernel';
import { IconButton, isPlainObject } from '@rbs/plugin-api';
import type { PieceProps, PlainValue, ServerApi } from '@rbs/plugin-api';
import contents from '../main';
import info from '../plugin';
import english from '../text/en.json' with { type: 'json' };
import { openTour } from '../tour-state';
import { TourView } from '../tour-view';

/** A box on the page that happy-dom says a target has, since it draws nothing. */
export type TestBox = { x: number; y: number; width: number; height: number };

export const SHOWN_BOX: TestBox = { x: 10, y: 10, width: 200, height: 100 };

// The English words for a full key like `tour.steps.play`, as the App would find them.
function findEnglish(fullKey: string): string {
  let words: PlainValue | undefined = english;
  for (const part of fullKey.split('.').slice(1)) {
    words = isPlainObject(words) ? words[part] : undefined;
  }
  return typeof words === 'string' ? words : fullKey;
}

/** Adds a window part with this tour target name, where the box says it is. */
export function addTarget(name: string, box: TestBox, isHidden = false): void {
  const element = document.createElement('div');
  element.dataset.rbsTarget = name;
  element.hidden = isHidden;
  element.getBoundingClientRect = () => DOMRect.fromRect(box);
  document.body.append(element);
}

/** The tour piece as the window has it: something to press that calls its act, as the Help menu's item does, then its view. */
export function TourPiece({ api }: PieceProps) {
  return (
    <>
      <IconButton
        icon="compass"
        label={api.text.find('start')}
        onClick={() => {
          openTour(api);
        }}
      />
      <TourView api={api} />
    </>
  );
}

/** Starts the tour plugin and shows a button that opens it. No server is set, unless `server` says so. */
export async function showTourButton(server: Partial<ServerApi> = {}) {
  const base = makeBaseStandIns();
  const kernel = await startPlugins({
    catalog: [{ info, load: () => Promise.resolve(contents) }],
    chosen: [info.name],
    base: {
      ...base,
      server: { ...base.server, ...server },
      findText: findEnglish,
    },
    reportError: (error) => {
      throw error;
    },
  });
  render(<TourPiece api={kernel.apiFor(info.name)} />);
  return kernel;
}

/** Sends the base's `app.welcomed`, as the App does once the welcome is answered. */
export async function answerWelcome(kernel: Awaited<ReturnType<typeof showTourButton>>) {
  // Messages arrive a moment after they are sent.
  await act(async () => {
    kernel.messages.send('app.welcomed', {});
    await Promise.resolve();
  });
}

/** Sends the base's `app.homeClosed`, as the window does when Home closes. */
export async function closeHome(kernel: Awaited<ReturnType<typeof showTourButton>>) {
  await act(async () => {
    kernel.messages.send('app.homeClosed', {});
    await Promise.resolve();
  });
}

export function startButton(): HTMLElement {
  return screen.getByRole('button', { name: english.start });
}

export function slidesWindow(): HTMLElement {
  return screen.getByRole('dialog', { name: english.slidesTitle });
}

export function pointerCard(): HTMLElement | null {
  return screen.queryByRole('dialog', { name: english.title });
}
