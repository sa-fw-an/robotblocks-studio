// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PlainValue, SentMessage } from '@rbs/plugin-api';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText, makeOpenReport, OpenReportNotice } from '../src/index';
import type { Loudness } from '../src/index';
import { makeFragments } from '../src/editor/fragments';
import { describeOpenReport } from '../src/window/open-report';
import type { ReportedProblem } from '../src/window/open-report';
import { makeToyProject, makeToyWorld } from './editor-test-base';

const findText = makeFindText({}, english);

afterEach(cleanup);

function makeFakeMessages() {
  const listeners: ((message: SentMessage) => void)[] = [];
  return {
    on: (_name: string, listener: (message: SentMessage) => void) => {
      listeners.push(listener);
    },
    sendOpened: (problems: PlainValue) => {
      act(() => {
        for (const listener of listeners) listener({ name: 'program.opened', data: { problems } });
      });
    },
  };
}

function showNotice() {
  const messages = makeFakeMessages();
  const report = makeOpenReport(messages);
  const heard: { words: string; loudness: Loudness | undefined }[] = [];
  const announcer = {
    announce: (words: string, loudness?: Loudness) => heard.push({ words, loudness }),
  };
  const { rerender } = render(
    <OpenReportNotice report={report} findText={findText} announcer={announcer} />,
  );
  const changeWords = (newFindText: typeof findText) => {
    rerender(<OpenReportNotice report={report} findText={newFindText} announcer={announcer} />);
  };
  return { messages, heard, changeWords };
}

test('the open report counts repairs together and names the plugins and files that are missing', () => {
  const problems: ReportedProblem[] = [
    { kind: 'brokenLink' },
    { kind: 'loop' },
    { kind: 'missingPlugin', plugin: 'paint' },
    { kind: 'missingAsset', name: 'meow.wav' },
  ];

  expect(describeOpenReport(problems, findText)).toEqual([
    'We fixed 2 problems in this project.',
    '1 block needs the paint plugin.',
    'The file meow.wav is missing.',
  ]);
});

test('a project opened with problems shows the report once, politely, until it is closed', () => {
  const { messages, heard } = showNotice();

  messages.sendOpened([{ kind: 'missingPlugin', block: 'b1', plugin: 'paint' }]);

  expect(screen.getByText('1 block needs the paint plugin.')).toBeDefined();
  expect(heard).toEqual([{ words: '1 block needs the paint plugin.', loudness: undefined }]);
  fireEvent.click(screen.getByRole('button', { name: 'OK, close' }));
  expect(screen.queryByText('1 block needs the paint plugin.')).toBeNull();
});

test('a clean project hides the last report', () => {
  const { messages } = showNotice();
  messages.sendOpened([{ kind: 'brokenLink', block: 'b1' }]);

  messages.sendOpened([]);

  expect(screen.queryByRole('region')).toBeNull();
});

test('new words for the report are shown but not said again', () => {
  const { messages, heard, changeWords } = showNotice();
  messages.sendOpened([{ kind: 'brokenLink', block: 'b1' }]);

  changeWords(makeFindText({ window: { openReport: { fixedOne: 'Fixed one.' } } }, english));

  expect(screen.getByText('Fixed one.')).toBeDefined();
  expect(heard).toHaveLength(1);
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
