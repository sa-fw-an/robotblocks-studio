import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, KeyboardEvent, ReactNode, RefObject } from 'react';
import { Icon, useFocusReturn } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { findTracked, isWaiting } from '../planet-memory';
import type { ListScreen } from '../shown-screens';
import type { Dialog } from './planet-dialogs';
import type { Planet } from './use-planet';

// The menu's gap below the project's title, and its smallest gap from the window's edge.
const GAP_PX = 6;
const EDGE_PX = 12;

type Item = { words: string; icon: IconName; act: () => void; isDisabled?: boolean };

// Under the project's title, whose menu opened it, its start edge lined up with the title's.
function useSpot(): CSSProperties {
  const [spot, setSpot] = useState<CSSProperties>({ top: EDGE_PX, insetInlineStart: EDGE_PX });
  useLayoutEffect(() => {
    const title = document.querySelector('[data-rbs-target="base.title"]');
    if (title === null) return;
    const box = title.getBoundingClientRect();
    const isRightToLeft = getComputedStyle(document.documentElement).direction === 'rtl';
    const start = isRightToLeft ? window.innerWidth - box.right : box.left;
    const top = box.bottom + GAP_PX;
    // On a phone held sideways the menu is taller than what is left, so it scrolls.
    const maxHeight = `calc(100dvh - ${top + EDGE_PX}px)`;
    setSpot({ top, maxHeight, insetInlineStart: Math.max(EDGE_PX, start) });
  }, []);
  return spot;
}

function moveFocus(event: KeyboardEvent<HTMLDivElement>, close: () => void): void {
  if (event.key === 'Escape') {
    event.preventDefault();
    event.stopPropagation();
    close();
    return;
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
  event.preventDefault();
  const step = event.key === 'ArrowDown' ? 1 : -1;
  const items = event.currentTarget.querySelectorAll<HTMLButtonElement>(
    '[role="menuitem"]:not(:disabled)',
  );
  const now = [...items].findIndex((item) => item === document.activeElement);
  // `at` counts from the end for a number below 0, so Up from the first item reaches the last.
  [...items].at((now + step) % items.length)?.focus();
}

function useCloseOnPressOutside(menu: RefObject<HTMLDivElement | null>, close: () => void) {
  useEffect(() => {
    const press = (event: PointerEvent) => {
      if (event.target instanceof Node && menu.current?.contains(event.target)) return;
      close();
    };
    document.addEventListener('pointerdown', press);
    return () => {
      document.removeEventListener('pointerdown', press);
    };
  }, [menu, close]);
}

// The focus moves out of the menu, not between its items.
function isLeaving({ relatedTarget, currentTarget }: FocusEvent): boolean {
  return relatedTarget !== null && !currentTarget.contains(relatedTarget);
}

type Ask = (dialog: Dialog) => void;

// The page's items, then How it works.
function pageItems(planet: Planet, ask: Ask): Item[] {
  const find = (key: string) => planet.api.text.find(`menu.${key}`);
  const show = (shown: ListScreen) => () => {
    planet.state.show(shown);
  };
  const tutorial = () => {
    ask({ kind: 'tutorial' });
  };
  const playlists: Item = { words: find('playlists'), icon: 'layers', act: show('playlists') };
  return [
    { words: find('explore'), icon: 'globe', act: show('explore') },
    { words: find('mine'), icon: 'folder', act: show('mine') },
    ...(planet.hasPlaylists ? [playlists] : []),
    { words: find('tutorial'), icon: 'help', act: tutorial },
  ];
}

// The open project's items: Track my project, or Save this moment and Time travel once it is tracked.
function projectItems(planet: Planet, ask: Ask): Item[] {
  const find = (key: string) => planet.api.text.find(`menu.${key}`);
  const tracked = findTracked(planet.memory, planet.api.program.read().id);
  if (tracked === undefined) {
    const track = () => {
      ask({ kind: 'track' });
    };
    return [{ words: find('track'), icon: 'bookmark', act: track, isDisabled: planet.isBusy }];
  }
  const saveMoment = () => {
    ask({ kind: 'moment', target: tracked, then: null });
  };
  const travel = () => {
    planet.state.showTimeTravel(tracked.repoName);
  };
  return [
    { words: find('saveMoment'), icon: 'save', act: saveMoment, isDisabled: planet.isBusy },
    { words: find('timeTravel'), icon: 'undo', act: travel },
  ];
}

// What the menu says about the open project: tracked or not, waiting to go online, and what it was remixed from.
function ProjectLine({ planet, id }: { planet: Planet; id: string }): ReactNode {
  const find = (key: string) => planet.api.text.find(`menu.${key}`);
  if (planet.isBusy) {
    return (
      <div className="planet-menu-head" id={id} role="status">
        <span className="planet-dot" aria-hidden="true" />
        <strong>{planet.api.text.find('done.working')}</strong>
      </div>
    );
  }
  const tracked = findTracked(planet.memory, planet.api.program.read().id);
  if (tracked === undefined) {
    return (
      <div className="planet-menu-head" id={id}>
        <span className="planet-dot" aria-hidden="true" />
        <div>
          <strong>{find('notTracked')}</strong>
          <span>{find('notTrackedHint')}</span>
        </div>
      </div>
    );
  }
  const credit = tracked.remixedFrom;
  return (
    <div className="planet-menu-head" id={id}>
      <span className="planet-dot is-on" aria-hidden="true" />
      <div>
        <strong>{find('tracked').replace('{title}', () => tracked.title)}</strong>
        <span>{find(isWaiting(tracked) ? 'waiting' : 'trackedHint')}</span>
        {credit !== null && (
          <span>
            {planet.api.text.find('card.remixedFrom').replace('{title}', () => credit.title)}
          </span>
        )}
      </div>
    </div>
  );
}

function MenuItems({ items, close }: { items: Item[]; close: () => void }): ReactNode {
  return items.map((item) => (
    <button
      key={item.words}
      type="button"
      role="menuitem"
      disabled={item.isDisabled}
      onClick={() => {
        close();
        item.act();
      }}
    >
      <Icon name={item.icon} />
      {item.words}
    </button>
  ));
}

/** The Planet menu: Track my project, or Save this moment and Time travel for a tracked one, then Explore, My Projects, My playlists and How it works. */
export function PlanetMenu({
  planet,
  ask,
}: {
  planet: Planet;
  ask: (dialog: Dialog) => void;
}): ReactNode {
  const menu = useRef<HTMLDivElement>(null);
  const headId = useId();
  const spot = useSpot();
  const close = () => {
    planet.state.show('nothing');
  };
  useFocusReturn();
  useCloseOnPressOutside(menu, close);
  useEffect(() => {
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
  }, []);
  const project = projectItems(planet, ask);
  const page = pageItems(planet, ask);
  return (
    <div
      ref={menu}
      className="planet-menu"
      role="menu"
      aria-label={planet.api.text.find('title')}
      aria-describedby={headId}
      style={spot}
      onKeyDown={(event) => {
        moveFocus(event, close);
      }}
      onBlur={(event) => {
        if (isLeaving(event)) close();
      }}
    >
      <ProjectLine planet={planet} id={headId} />
      <MenuItems items={project} close={close} />
      <div className="planet-menu-line" role="separator" />
      <MenuItems items={page} close={close} />
    </div>
  );
}
