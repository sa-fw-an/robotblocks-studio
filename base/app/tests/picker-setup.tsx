import { render, screen } from '@testing-library/react';
import type { ComponentType } from 'react';
import type { PickerProps, PlainValue, PluginApi } from '@rbs/plugin-api';
import { makeFindText } from '../src/index';
import { PickerWordsContext } from '../src/pickers/picker-words';
import { Wheel } from '../src/pickers/wheel';
import english from '../text/en.json' with { type: 'json' };

const findText = makeFindText(english, english);
// Every letter is this wide, as a share of the font size, so word widths are known in tests.
const LETTER_WIDTH = 0.6;

/** What a picker sent back: every preview and every commit, and the words it announced. */
export type PickerCalls = { previews: PlainValue[]; commits: PlainValue[]; announced: string[] };

function notInThisTest(): never {
  throw new Error('This picker test hands no plugin api');
}

// The base pickers never use the api, so every part of it throws.
const NO_API: PluginApi = {
  services: { provide: notInThisTest, get: notInThisTest, find: notInThisTest },
  messages: { send: notInThisTest, on: notInThisTest },
  settings: { read: notInThisTest, change: notInThisTest },
  text: { find: notInThisTest, pluginTitle: notInThisTest },
  announce: notInThisTest,
  notify: notInThisTest,
  program: { read: notInThisTest, apply: notInThisTest, findSlotValues: notInThisTest },
  blocks: { find: notInThisTest, list: notInThisTest },
  engine: {
    trigger: notInThisTest,
    holdRunUntil: notInThisTest,
    renderHeadless: notInThisTest,
    isRendering: notInThisTest,
    status: notInThisTest,
    listThreads: notInThisTest,
    record: notInThisTest,
  },
  time: {
    now: notInThisTest,
    toClockTime: notInThisTest,
    provideClock: notInThisTest,
    bookVisual: notInThisTest,
  },
  tools: { open: notInThisTest, showBlock: notInThisTest, play: notInThisTest },
  assets: { store: notInThisTest, read: notInThisTest },
  files: {
    addOpener: notInThisTest,
    saveFile: notInThisTest,
    readFile: notInThisTest,
    openProject: notInThisTest,
  },
  server: { address: () => null },
};

type GivenProps = Partial<
  Pick<PickerProps, 'value' | 'rules' | 'quickPicks' | 'options' | 'pickerOptions'>
>;

/** Draws one picker on its own, with English words, and records what it sends back. */
export function renderPicker(
  Picker: ComponentType<PickerProps>,
  given: GivenProps = {},
): PickerCalls {
  const calls: PickerCalls = { previews: [], commits: [], announced: [] };
  const words = {
    findText,
    findOptionWord: (id: string) => `${id} word`,
    announcer: { announce: (announced: string) => calls.announced.push(announced) },
    measureText: (text: string, fontSize: number) => text.length * fontSize * LETTER_WIDTH,
  };
  render(
    <PickerWordsContext.Provider value={words}>
      <Picker
        value={given.value === undefined ? 0 : given.value}
        rules={given.rules ?? {}}
        quickPicks={given.quickPicks ?? []}
        options={given.options}
        pickerOptions={given.pickerOptions ?? {}}
        api={NO_API}
        parts={{ Wheel }}
        preview={(value) => {
          calls.previews.push(value);
        }}
        commit={(value) => {
          calls.commits.push(value);
        }}
        cancel={() => undefined}
      />
    </PickerWordsContext.Provider>,
  );
  return calls;
}

/** The problem the open picker shows under its box: the part the box's `aria-describedby` names. */
export function shownProblem(): HTMLElement {
  const id = screen.getByRole('textbox', { name: 'Type a value' }).getAttribute('aria-describedby');
  const problem = id === null ? null : document.getElementById(id);
  if (problem === null) throw new Error('The picker shows no problem');
  return problem;
}
