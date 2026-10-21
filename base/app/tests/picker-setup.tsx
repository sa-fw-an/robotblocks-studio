import { render } from '@testing-library/react';
import type { ComponentType } from 'react';
import type { PickerProps, PlainValue } from '@rbs/plugin-api';
import { makeFindText } from '../src/index';
import { PickerWordsContext } from '../src/pickers/picker-words';
import english from '../text/en.json' with { type: 'json' };

const findText = makeFindText(english, english);

/** What a picker sent back: every preview and every commit. */
export type PickerCalls = { previews: PlainValue[]; commits: PlainValue[] };

/** Draws one picker on its own, with English words, and records what it sends back. */
export function renderPicker(
  Picker: ComponentType<PickerProps>,
  given: Partial<Pick<PickerProps, 'value' | 'rules' | 'quickPicks' | 'options'>> = {},
): PickerCalls {
  const calls: PickerCalls = { previews: [], commits: [] };
  const words = { findText, findOptionWord: (id: string) => `${id} word` };
  render(
    <PickerWordsContext.Provider value={words}>
      <Picker
        value={given.value ?? 0}
        rules={given.rules ?? {}}
        quickPicks={given.quickPicks ?? []}
        options={given.options}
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
