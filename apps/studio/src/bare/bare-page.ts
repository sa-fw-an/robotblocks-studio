import { baseClock } from '@rbs/engine';
import type { PlainValue } from '@rbs/plugin-api';
import { ProjectFileError } from '@rbs/program';
import { catalog } from '../catalog';
import { startBase } from '../start-base';
import type { Base } from '../start-base';
import { makeWorkerTimer } from '../wake-up-timer';
import words from './text/en.json';

// The same seed as the headless tests, so the printed lines match (12 §5).
const SEED = 1;
const RUN_MESSAGES = ['run.started', 'run.paused', 'run.resumed', 'run.stopped', 'run.finished'];

type Page = { controls: HTMLElement; status: HTMLElement; printed: HTMLElement };

function addElement<Tag extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: Tag,
  text = '',
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

function addButton(parent: HTMLElement, text: string, onClick: () => void): void {
  addElement(parent, 'button', text).addEventListener('click', onClick);
}

function showStatus(base: Base, page: Page): void {
  page.status.textContent = words[base.engine.status()];
}

async function openChosenFile(input: HTMLInputElement, base: Base, page: Page): Promise<void> {
  const file = input.files?.[0];
  if (file === undefined) return;
  base.engine.stop();
  page.printed.replaceChildren();
  try {
    base.program.open(await file.text());
    showStatus(base, page);
  } catch (error) {
    if (!(error instanceof ProjectFileError)) throw error;
    page.status.textContent = words.cantOpen;
  }
}

function addFileInput(base: Base, page: Page): void {
  const label = addElement(page.controls, 'label', words.projectFile);
  const input = addElement(label, 'input');
  input.type = 'file';
  input.accept = '.json,application/json';
  input.addEventListener('change', () => {
    void openChosenFile(input, base, page);
  });
}

function addRunButtons(base: Base, page: Page): void {
  addButton(page.controls, words.play, () => {
    page.printed.replaceChildren();
    void base.engine.play(SEED);
  });
  addButton(page.controls, words.pause, () => {
    base.engine.pause();
  });
  addButton(page.controls, words.resume, () => {
    base.engine.resume();
  });
  addButton(page.controls, words.step, () => {
    base.engine.step();
  });
  addButton(page.controls, words.stop, () => {
    base.engine.stop();
  });
}

function readText(data: PlainValue): string {
  if (typeof data !== 'object' || data === null || !('text' in data)) return '';
  return typeof data.text === 'string' ? data.text : '';
}

function listen(base: Base, page: Page): void {
  base.kernel.messages.on('logic.printed', (message) => {
    addElement(page.printed, 'li', readText(message.data));
  });
  for (const name of RUN_MESSAGES) {
    base.kernel.messages.on(name, () => {
      showStatus(base, page);
    });
  }
}

function makePage(root: HTMLElement): Page {
  addElement(root, 'h1', words.title);
  const controls = addElement(root, 'p');
  const status = addElement(root, 'p');
  addElement(root, 'h2', words.printed);
  return { controls, status, printed: addElement(root, 'ol') };
}

async function startPage(): Promise<void> {
  const root = document.getElementById('bare');
  if (root === null) throw new Error('bare.html has no #bare element');
  document.title = words.title;
  const page = makePage(root);
  const base = await startBase({
    catalog,
    chosen: ['logic'],
    clock: baseClock,
    timer: makeWorkerTimer(),
    reportError: (error) => {
      window.reportError(error);
    },
  });
  addFileInput(base, page);
  addRunButtons(base, page);
  listen(base, page);
  showStatus(base, page);
}

void startPage();
