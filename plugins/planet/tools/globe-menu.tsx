import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, ReactNode, RefObject } from 'react';
import { Icon, useFocusReturn } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import { findTracked } from '../planet-memory';
import type { Shown } from '../planet-state';
import type { Dialog } from './planet-dialogs';
import type { Planet } from './use-planet';

// The menu's gap below its button, and from the window's edge when it can't sit under it.
const GAP_PX = 6;
const EDGE_PX = 12;

type Item = { words: string; icon: IconName; act: () => void };

// Under the globe button, its end edge lined up with the button's. Moved into More, it has no box: the corner then.
function useSpot(menu: RefObject<HTMLDivElement | null>): CSSProperties {
  const [spot, setSpot] = useState<CSSProperties>({ top: EDGE_PX, insetInlineEnd: EDGE_PX });
  useLayoutEffect(() => {
    const button = menu.current?.closest('[data-rbs-target]')?.getBoundingClientRect();
    if (button === undefined || button.width === 0) return;
    const isRightToLeft = getComputedStyle(document.documentElement).direction === 'rtl';
    const end = isRightToLeft ? button.left : window.innerWidth - button.right;
    setSpot({ top: button.bottom + GAP_PX, insetInlineEnd: Math.max(EDGE_PX, end) });
  }, [menu]);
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
  const items = event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
  const now = [...items].findIndex((item) => item === document.activeElement);
  // `at` counts from the end for a number below 0, so Up from the first item reaches the last.
  [...items].at((now + step) % items.length)?.focus();
}

// A press outside the menu closes it. A press on the globe button is left to the button, which closes it too.
function useCloseOnPressOutside(menu: RefObject<HTMLDivElement | null>, close: () => void) {
  useEffect(() => {
    const press = (event: PointerEvent) => {
      const item = menu.current?.closest('[data-rbs-target]');
      if (event.target instanceof Node && item?.contains(event.target)) return;
      close();
    };
    document.addEventListener('pointerdown', press);
    return () => {
      document.removeEventListener('pointerdown', press);
    };
  }, [menu, close]);
}

type Ask = (dialog: Dialog) => void;

// The page's items, then How it works.
function pageItems(planet: Planet, ask: Ask): Item[] {
  const find = (key: string) => planet.api.text.find(`menu.${key}`);
  const show = (shown: Shown) => () => {
    planet.state.show(shown);
  };
  const tutorial = () => {
    ask({ kind: 'tutorial' });
  };
  return [
    { words: find('explore'), icon: 'globe', act: show('explore') },
    { words: find('mine'), icon: 'folder', act: show('mine') },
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
    return [{ words: find('track'), icon: 'bookmark', act: track }];
  }
  const saveMoment = () => {
    ask({ kind: 'moment', target: tracked, then: null });
  };
  const travel = () => {
    planet.state.showTimeTravel(tracked.repoName);
  };
  return [
    { words: find('saveMoment'), icon: 'save', act: saveMoment },
    { words: find('timeTravel'), icon: 'undo', act: travel },
  ];
}

// What the menu says about the open project: tracked or not, waiting to go online, and what it was remixed from.
function ProjectLine({ planet, id }: { planet: Planet; id: string }): ReactNode {
  const find = (key: string) => planet.api.text.find(`menu.${key}`);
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
        <strong>{find('tracked').replace('{title}', tracked.title)}</strong>
        <span>{find(tracked.ownerKey === null ? 'waiting' : 'trackedHint')}</span>
        {credit !== null && (
          <span>{planet.api.text.find('card.remixedFrom').replace('{title}', credit.title)}</span>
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

/** The globe's menu: Track my project, or Save this moment and Time travel for a tracked one, then Explore, My projects and How it works. */
export function GlobeMenu({
  planet,
  ask,
}: {
  planet: Planet;
  ask: (dialog: Dialog) => void;
}): ReactNode {
  const menu = useRef<HTMLDivElement>(null);
  const headId = useId();
  const spot = useSpot(menu);
  const close = () => {
    planet.state.show('nothing');
  };
  useFocusReturn();
  useCloseOnPressOutside(menu, close);
  useEffect(() => {
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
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
    >
      <ProjectLine planet={planet} id={headId} />
      <MenuItems items={project} close={close} />
      <div className="planet-menu-line" role="separator" />
      <MenuItems items={page} close={close} />
    </div>
  );
}
