// @vitest-environment happy-dom
import { cleanup, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, expect, test } from 'vitest';
import { useFocusReturn } from '@rbs/plugin-api';

const OPEN = 'Open';
const VALUE = 'value';

afterEach(cleanup);

function Panel() {
  useFocusReturn();
  return <input aria-label={VALUE} autoFocus />;
}

function Page({ isOpen }: { isOpen: boolean }) {
  return (
    <StrictMode>
      <button type="button">{OPEN}</button>
      {isOpen && <Panel />}
    </StrictMode>
  );
}

test('a panel keeps the focus as it opens, and gives it back as it closes', () => {
  const { rerender } = render(<Page isOpen={false} />);
  screen.getByRole('button').focus();

  rerender(<Page isOpen />);
  expect(document.activeElement).toBe(screen.getByLabelText(VALUE));

  rerender(<Page isOpen={false} />);
  expect(document.activeElement).toBe(screen.getByRole('button'));
});
