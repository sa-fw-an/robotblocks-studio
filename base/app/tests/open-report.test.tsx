// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { PlainValue, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText, makeOpenReport, OpenReportDialog } from '../src/index';
import type { Loudness, PluginOffer } from '../src/index';
import { makeFragments } from '../src/editor/fragments';
import { describeOpenReport } from '../src/window/open-report';
import type { ReportedProblem } from '../src/window/open-report';
import { makeToyProject, makeToyWorld } from './editor-test-base';

const findText = makeFindText({}, english);
const PLUGIN_TITLES: Record<string, string> = { paint: 'Paint' };
const plugins = {
  title: (plugin: string) => PLUGIN_TITLES[plugin] ?? plugin,
  isInCatalog: (plugin: string) => plugin in PLUGIN_TITLES,
};
const NOT_IN_APP_LINE =
  "1 block isn't available in this app. It shows as a grey block, and a stack stops when it gets to it.";

afterEach(cleanup);

function makeFakeMessages() {
  const listeners: { name: string; listener: (message: SentMessage) => void }[] = [];
  return {
    on: (name: string, listener: (message: SentMessage) => void) => {
      listeners.push({ name, listener });
    },
    sendOpened: (problems: PlainValue) => {
      act(() => {
        for (const { name, listener } of listeners) {
          if (name === 'program.opened') listener({ name, data: { problems } });
        }
      });
    },
  };
}

function showNotice(offer?: PluginOffer) {
  const messages = makeFakeMessages();
  const report = makeOpenReport(messages);
  const heard: { words: string; loudness: Loudness | undefined }[] = [];
  const announcer = {
    announce: (words: string, loudness?: Loudness) => heard.push({ words, loudness }),
  };
  const showWith = (words: typeof findText) => (
    <OpenReportDialog
      report={report}
      offer={offer}
      findText={words}
      plugins={plugins}
      announcer={announcer}
    />
  );
  const { rerender } = render(showWith(findText));
  const changeWords = (newFindText: typeof findText) => {
    rerender(showWith(newFindText));
  };
  return { messages, report, heard, changeWords };
}

test('the open report counts repairs together and names the missing plugins by title, and files', () => {
  const problems: ReportedProblem[] = [
    { kind: 'brokenLink' },
    { kind: 'loop' },
    { kind: 'missingPlugin', plugin: 'paint' },
    { kind: 'missingAsset', name: 'meow.wav' },
  ];

  expect(describeOpenReport(problems, findText, plugins)).toEqual([
    'We fixed 2 problems in this project.',
    '1 block needs the Paint plugin.',
    'The file meow.wav is missing.',
  ]);
});

test('blocks from a plugin the app does not have are named as not in this app', () => {
  const problems: ReportedProblem[] = [
    { kind: 'missingPlugin', plugin: 'old-app' },
    { kind: 'missingPlugin', plugin: 'old-app' },
  ];

  expect(describeOpenReport(problems, findText, plugins)).toEqual([
    "2 blocks aren't available in this app. They show as grey blocks, and a stack stops when it gets to one.",
  ]);
});

test('a plugin the app does not have is not called a plugin to turn on', () => {
  const { messages } = showNotice();

  messages.sendOpened([{ kind: 'missingPlugin', block: 'b1', plugin: 'old-app' }]);

  const report = screen.getByRole('alertdialog', { name: 'What we changed when opening' });
  expect(within(report).getByText(NOT_IN_APP_LINE)).toBeDefined();
  expect(screen.queryByText('1 block needs the old-app plugin.')).toBeNull();
});

test('a project opened with problems shows the report once, politely, until it is closed', () => {
  const { messages, heard } = showNotice();

  messages.sendOpened([{ kind: 'missingPlugin', block: 'b1', plugin: 'paint' }]);

  const report = screen.getByRole('alertdialog', { name: 'What we changed when opening' });
  expect(within(report).getByText('1 block needs the Paint plugin.')).toBeDefined();
  expect(heard).toEqual([{ words: '1 block needs the Paint plugin.', loudness: undefined }]);
  fireEvent.click(screen.getByRole('button', { name: 'OK, close' }));
  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('a plugin offer and the open report show as one dialog, and Turn on answers both', () => {
  const answers: string[] = [];
  const offer = {
    names: 'Paint',
    turnOn: () => answers.push('turnOn'),
    dismiss: () => answers.push('dismiss'),
  };
  const { messages } = showNotice(offer);

  messages.sendOpened([{ kind: 'missingPlugin', block: 'b1', plugin: 'paint' }]);

  const dialog = screen.getByRole('alertdialog', {
    name: 'Turn on plugins?',
    description: 'This project uses Paint. Turn on now? 1 block needs the Paint plugin.',
  });
  fireEvent.click(within(dialog).getByRole('button', { name: 'Turn on' }));
  expect(answers).toEqual(['turnOn']);
  expect(screen.queryByText('1 block needs the Paint plugin.')).toBeNull();
});

test('a clean project hides the last report', () => {
  const { messages } = showNotice();
  messages.sendOpened([{ kind: 'brokenLink', block: 'b1' }]);

  messages.sendOpened([]);

  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('new words for the report are shown but not said again', () => {
  const { messages, heard, changeWords } = showNotice();
  messages.sendOpened([{ kind: 'brokenLink', block: 'b1' }]);

  changeWords(makeFindText({ window: { openReport: { fixedOne: 'Fixed one.' } } }, english));

  expect(screen.getByText('Fixed one.')).toBeDefined();
  expect(heard).toHaveLength(1);
});

test("a file opener's own lines show under the report's lines, and are said too", () => {
  const { messages, report, heard } = showNotice();
  messages.sendOpened([{ kind: 'brokenLink', block: 'b1' }]);

  act(() => {
    report.showPluginLines(['This old project had 2 strange blocks.']);
  });

  const items = within(screen.getByRole('alertdialog')).getAllByRole('listitem');
  expect(items.map((item) => item.textContent)).toEqual([
    'We fixed 1 problem in this project.',
    'This old project had 2 strange blocks.',
  ]);
  expect(heard.at(-1)?.words).toBe(
    'We fixed 1 problem in this project. This old project had 2 strange blocks.',
  );
});

test("a file opener's lines show the report even when the open check found nothing", () => {
  const { messages, report } = showNotice();
  messages.sendOpened([]);

  act(() => {
    report.showPluginLines(['This old project had 2 strange blocks.']);
  });

  const dialog = screen.getByRole('alertdialog', { name: 'What we changed when opening' });
  expect(within(dialog).getByText('This old project had 2 strange blocks.')).toBeDefined();
});

test("an opener's lines take the place of the missing plugin lines", () => {
  const { messages, report } = showNotice();
  messages.sendOpened([{ kind: 'missingPlugin', block: 'b1', plugin: 'old' }]);

  act(() => {
    report.showPluginLines(['This old project had 1 strange block.']);
  });

  expect(screen.queryByText(NOT_IN_APP_LINE)).toBeNull();
  expect(screen.getByText('This old project had 1 strange block.')).toBeDefined();
});

test("the next project opened leaves the last opener's lines out", () => {
  const { messages, report } = showNotice();
  act(() => {
    report.showPluginLines(['This old project had 1 strange block.']);
  });

  messages.sendOpened([]);

  expect(screen.queryByRole('alertdialog')).toBeNull();
});

test('a paste that finds problems puts them in the open report', async () => {
  const project = makeToyProject({ b1: { name: 'paint.brush' } }, [{ top: 'b1', x: 0, y: 0 }]);
  const world = await makeToyWorld(project);
  const reported: (readonly ReportedProblem[])[] = [];
  const fragments = makeFragments({
    setup: world.setup,
    readProject: () => world.source.read(),
    storedAssetHashes: () => Promise.resolve(new Set()),
    reportProblems: (problems) => reported.push(problems),
  });

  await fragments.paste(fragments.copy(project, ['b1']), { x: 40, y: 40 }, 'editor.steps.paste');

  expect(reported.flat().map((problem) => problem.kind)).toEqual(['missingPlugin']);
});
