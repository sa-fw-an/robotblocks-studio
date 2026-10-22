// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { makeFindText } from '../src/index';
import { PhoneBar } from '../src/window/PhoneBar';
import english from '../text/en.json' with { type: 'json' };

afterEach(cleanup);

function showPhoneBar(direction: 'ltr' | 'rtl', choose: (view: string) => void): void {
  render(
    <div dir={direction}>
      <PhoneBar
        views={['blocks', 'stage', 'panels']}
        chosen="blocks"
        choose={choose}
        isPaletteOpen={false}
        togglePalettes={() => undefined}
        findText={makeFindText(english, {})}
      />
    </div>,
  );
}

test('Right arrow moves to the next view tab', () => {
  const choose = vi.fn();
  showPhoneBar('ltr', choose);

  fireEvent.keyDown(screen.getByRole('tab', { name: 'Blocks' }), { key: 'ArrowRight' });

  expect(choose).toHaveBeenCalledWith('stage');
});

test('right to left, Left arrow moves to the next view tab, which is drawn to the left', () => {
  const choose = vi.fn();
  showPhoneBar('rtl', choose);

  fireEvent.keyDown(screen.getByRole('tab', { name: 'Blocks' }), { key: 'ArrowLeft' });

  expect(choose).toHaveBeenCalledWith('stage');
});
