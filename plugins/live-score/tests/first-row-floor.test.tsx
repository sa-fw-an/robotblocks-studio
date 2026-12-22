// @vitest-environment happy-dom
import { useRef } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { useFirstRowFloor } from '../tools/use-first-row-floor';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const ROOM_BELOW = 40;

function Frame({ staves }: { staves: string[] }) {
  const frameRef = useRef<HTMLDivElement>(null);
  useFirstRowFloor(frameRef, ROOM_BELOW);
  return (
    <div ref={frameRef} data-testid="frame">
      {staves.map((staff) => (
        <div key={staff} className="live-score-row" data-staff={staff} />
      ))}
    </div>
  );
}

test('the frame keeps room for the whole first staff, not only the loop brackets above it', () => {
  // happy-dom lays nothing out, so each row is given a height of 100.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 0, 100),
  );

  render(<Frame staves={['loops', 'pitch', 'turtle']} />);

  expect(screen.getByTestId('frame').style.minHeight).toBe('240px');
});
