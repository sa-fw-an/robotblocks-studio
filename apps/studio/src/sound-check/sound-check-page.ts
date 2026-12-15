import { baseClock } from '@rbs/engine';
import { catalog } from '../catalog';
import { addButton, addElement } from '../page-elements';
import { NO_ASSETS, NO_TOOL_WINDOWS, NO_USER_SETTINGS, startBase } from '../start-base';
import type { Base } from '../start-base';
import { makeWorkerTimer } from '../wake-up-timer';
import { beepPlugin } from './beep-plugin';
import steadyBeat from './steady-beat.json?raw';
import { addTryASound } from './try-a-sound';
import words from './text/en.json';

const SEED = 1;
const RUN_MESSAGES = ['run.started', 'run.stopped', 'run.finished'];

function listenForStatus(base: Base, status: HTMLElement): void {
  for (const name of RUN_MESSAGES) {
    base.kernel.messages.on(name, () => {
      status.textContent = words[base.engine.status()];
    });
  }
}

async function startPage(): Promise<void> {
  const root = document.getElementById('sound-check');
  if (root === null) throw new Error('sound-check.html has no #sound-check element');
  document.title = words.title;
  addElement(root, 'h1', words.title);
  const controls = addElement(root, 'p');
  const status = addElement(root, 'p', words.stopped);
  const base = await startBase({
    catalog: [...catalog, beepPlugin],
    chosen: ['logic', 'sound', 'music', 'drums', 'beep'],
    // This test page has no live regions and no notifications, so what plugins say goes nowhere.
    announce: () => undefined,
    notify: () => undefined,
    assets: NO_ASSETS,
    presetSettings: {},
    ...NO_USER_SETTINGS,
    ...NO_TOOL_WINDOWS,
    clock: baseClock,
    timer: makeWorkerTimer(),
    reportError: (error) => {
      window.reportError(error);
    },
  });
  base.program.open(steadyBeat);
  // Pressing Play is also the click that lets the browser start sound.
  addButton(controls, words.play, () => {
    void base.engine.play(SEED);
  });
  addButton(controls, words.stop, () => {
    base.engine.stop();
  });
  listenForStatus(base, status);
  addTryASound(root, base);
}

void startPage();
