import { fireEvent, screen } from '@testing-library/react';
import type { FoundBlock } from '../../tools/services';

/** Picks `words` in the dropdown named `label`: a dropdown is named by its label, then the words of its chosen option. */
export function pick(label: string, words: string): void {
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^${label}`) }));
  fireEvent.click(screen.getByRole('option', { name: words }));
}

/** A set-temperament block for just intonation from sol 3, as found inside the tool block. */
export const JUST_FROM_G3: FoundBlock[] = [
  {
    id: 'b2',
    block: {
      name: 'music.set-temperament',
      slots: { temperament: 'just', base: { name: 'sol', octave: 3 } },
    },
  },
];
