// @vitest-environment happy-dom
import { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test, vi } from 'vitest';
import { useContractOnClose } from '../src/close-motion';

function Question() {
  const popupRef = useRef<HTMLDivElement>(null);
  useContractOnClose(popupRef);
  return (
    <div ref={popupRef} role="presentation">
      <form role="alertdialog">
        <button type="button" />
      </form>
    </div>
  );
}

test('the fading copy of a closed popup has no roles, so nothing finds a dialog in it', async () => {
  // A copy with an animation stays on the page while it fades.
  vi.spyOn(HTMLElement.prototype, 'getAnimations').mockReturnValue([{} as Animation]);
  const place = document.createElement('div');
  document.body.append(place);
  const root = createRoot(place);
  act(() => {
    root.render(<Question />);
  });

  act(() => {
    root.render(null);
  });
  await Promise.resolve();

  expect(place.querySelector('.is-closing')).not.toBeNull();
  expect(place.querySelectorAll('[role]')).toHaveLength(0);
  root.unmount();
  vi.restoreAllMocks();
});
