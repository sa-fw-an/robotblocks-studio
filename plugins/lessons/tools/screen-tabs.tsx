import type { ReactNode } from 'react';

/** Which half of the tool shows: the lessons or the Explorer Journal. */
export type Half = 'lessons' | 'journal';

type ScreenTabsProps = {
  chosen: Half;
  find: (key: string) => string;
  choose: (half: Half) => void;
};

const HALVES: readonly Half[] = ['lessons', 'journal'];

/** The switch between Lessons and the Explorer Journal. */
export function ScreenTabs({ chosen, find, choose }: ScreenTabsProps): ReactNode {
  return (
    <div role="group" aria-label={find('title')} className="rbs-tool-tabs">
      {HALVES.map((half) => (
        <button
          key={half}
          type="button"
          aria-pressed={half === chosen}
          onClick={() => {
            choose(half);
          }}
        >
          {find(`views.${half}`)}
        </button>
      ))}
    </div>
  );
}
