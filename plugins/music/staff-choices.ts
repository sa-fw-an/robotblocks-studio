import type { StageGridOffer } from '../stage/services';
import { STAFF_NAMES, staffGrid } from './staff-grid';

// From the menu no key is playing, so the staffs show no key signature.
/** The staffs, offered in the stage window's Grid menu. `find` finds the music plugin's words. */
export function staffOffer(find: (key: string) => string): StageGridOffer {
  return {
    heading: () => find('staffs'),
    choices: STAFF_NAMES.map((name) => ({
      name: `music.${name}`,
      words: () => find(`show-staff.options.${name}`),
      grid: () => staffGrid(name, []),
    })),
  };
}
