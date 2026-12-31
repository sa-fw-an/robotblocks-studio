// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import english from '../text/en.json' with { type: 'json' };
import { makeFindText } from '../src/index';
import { RenameDialog } from '../src/storage/project-row';

const TITLE = 'Waves';

afterEach(cleanup);

// Collects what the dialog answers with.
function showRename() {
  const answers: (string | undefined)[] = [];
  render(
    <RenameDialog
      title={TITLE}
      findText={makeFindText({}, english)}
      onDone={(newTitle) => answers.push(newTitle)}
    />,
  );
  const nameBox = screen.getByRole<HTMLInputElement>('textbox', { name: 'Project name' });
  return { answers, nameBox };
}

test("the dialog opens with the project's title selected", () => {
  const { nameBox } = showRename();

  expect(document.activeElement).toBe(nameBox);
  expect(nameBox.value).toBe(TITLE);
  expect([nameBox.selectionStart, nameBox.selectionEnd]).toEqual([0, TITLE.length]);
});

test.each([
  { typed: '  Rain song ', newTitle: 'Rain song' },
  { typed: '   ', newTitle: undefined },
])('Rename with "$typed" in the box gives the title $newTitle', ({ typed, newTitle }) => {
  const { answers, nameBox } = showRename();
  fireEvent.change(nameBox, { target: { value: typed } });

  fireEvent.click(screen.getByRole('button', { name: 'Rename' }));

  expect(answers).toEqual([newTitle]);
});

test('Cancel gives no new title', () => {
  const { answers, nameBox } = showRename();
  fireEvent.change(nameBox, { target: { value: 'Rain song' } });

  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

  expect(answers).toEqual([undefined]);
});
