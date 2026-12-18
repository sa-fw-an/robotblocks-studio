import { fireEvent, screen } from '@testing-library/react';
import { vi } from 'vitest';

/** Each recorded note as `words · length`, its length being the one picked in its list. */
export function recordedNotes(): string[] {
  const list = screen.getByRole('list', { name: 'Recorded notes' });
  return [...list.querySelectorAll('li')].map((note) => {
    const length = note.querySelector('.rbs-dropdown-value')?.textContent;
    return `${note.querySelector('span')?.textContent ?? ''} · ${length ?? ''}`;
  });
}

/** A press that lasts 2/3 of a second: a quarter note at 90 beats a minute. */
export function pressAQuarterNote(key: string): void {
  const clock = { now: 1000 };
  vi.spyOn(performance, 'now').mockImplementation(() => clock.now);
  const pianoKey = screen.getByRole('button', { name: key });
  fireEvent.pointerDown(pianoKey, { pointerId: 1 });
  clock.now += 2000 / 3;
  fireEvent.pointerUp(pianoKey, { pointerId: 1 });
}
