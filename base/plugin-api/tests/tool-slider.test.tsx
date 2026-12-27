// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import { ToolSlider } from '../src/index';

// Lets React know these tests drive it by hand, with act.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

// React hears a moved slider only when its value is set as a person sets it, past React's own setter.
function moveTo(place: HTMLElement, value: string): void {
  const slider = place.querySelector('input');
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  act(() => {
    setter?.set?.call(slider, value);
    slider?.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

test('a slider drawn again in the middle of a drag goes on, and one taken away gives the drag up', () => {
  const place = document.createElement('div');
  document.body.append(place);
  const root = createRoot(place);
  const told: string[] = [];
  const draw = (label: string) => {
    act(() => {
      root.render(
        <ToolSlider
          label={label}
          value={50}
          onDrag={(value) => told.push(`drag ${String(value)}`)}
          onSave={(value) => told.push(`save ${String(value)}`)}
          onCancel={() => told.push('cancel')}
        />,
      );
    });
  };

  draw('First');
  moveTo(place, '80');
  draw('Second');
  expect(told).toEqual(['drag 80']);
  act(() => {
    root.unmount();
  });

  expect(told).toEqual(['drag 80', 'cancel']);
});
