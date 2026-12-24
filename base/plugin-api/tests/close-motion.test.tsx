// @vitest-environment happy-dom
import { act, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, expect, test, vi } from 'vitest';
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

afterEach(() => {
  vi.restoreAllMocks();
});

// Opens a popup and closes it again while its closing animation is at `finished`. Gives back the place it was in.
async function closePopup(finished: Promise<Animation>): Promise<HTMLElement> {
  vi.spyOn(HTMLElement.prototype, 'getAnimations').mockReturnValue([{ finished } as Animation]);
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
  return place;
}

test('the fading copy of a closed popup has no roles, so nothing finds a dialog in it', async () => {
  const place = await closePopup(new Promise(() => undefined));

  expect(place.querySelector('.is-closing')).not.toBeNull();
  expect(place.querySelectorAll('[role]')).toHaveLength(0);
});

test('a closed popup leaves nothing behind when the browser cancels its animation', async () => {
  const place = await closePopup(Promise.reject(new DOMException('cancelled', 'AbortError')));

  await vi.waitFor(() => {
    expect(place.querySelector('.is-closing')).toBeNull();
  });
});
