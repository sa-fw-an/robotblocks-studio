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

// The page's two items, then the open project's.
function listItems(
  planet: Planet,
  ask: (dialog: Dialog) => void,
): { page: Item[]; project: Item[] } {
  const find = (key: string) => planet.api.text.find(`menu.${key}`);
  const tracked = findTracked(planet.memory, planet.api.program.read().id);
  const show = (shown: Shown) => () => {
    planet.state.show(shown);
  };
  const open = (dialog: Dialog) => () => {
    ask(dialog);
  };
  const page: Item[] = [
    { words: find('explore'), icon: 'globe', act: show('explore') },
    { words: find('mine'), icon: 'folder', act: show('mine') },
  ];
  if (tracked === undefined) {
    const start = open({ kind: 'publish', target: null });
    return { page, project: [{ words: find('startTracking'), icon: 'share', act: start }] };
  }
  return {
    page,
    project: [
      {
        words: find('saveMoment'),
        icon: 'bookmark',
        act: open({ kind: 'moment', target: tracked }),
      },
      {
        words: find('timeTravel'),
        icon: 'layers',
        act: open({ kind: 'history', target: tracked }),
      },
    ],
  };
}

// What the menu says about the open project: tracked or not, and what it was remixed from.
function ProjectLine({ planet, id }: { planet: Planet; id: string }): ReactNode {
  const find = (key: string) => planet.api.text.find(`menu.${key}`);
  const openId = planet.api.program.read().id;
  const tracked = findTracked(planet.memory, openId);
  const remixOf = planet.memory.remixOf?.project === openId ? planet.memory.remixOf : null;
  return (
    <div className="planet-menu-head" id={id}>
      <span
        className={tracked === undefined ? 'planet-dot' : 'planet-dot is-on'}
        aria-hidden="true"
      />
      <div>
        <strong>{tracked === undefined ? find('notTracked') : find('tracked')}</strong>
        <span>
          {tracked === undefined
            ? find('notTrackedHint')
            : find('trackedAs').replace('{title}', tracked.title)}
        </span>
        {remixOf !== null && (
          <span>{planet.api.text.find('card.remixedFrom').replace('{title}', remixOf.title)}</span>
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

/** The globe's menu: Explore and My projects, then Start tracking, or Save this moment and Time travel for a tracked project. */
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
  const { page, project } = listItems(planet, ask);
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
      <MenuItems items={page} close={close} />
      <div className="planet-menu-line" role="separator" />
      <MenuItems items={project} close={close} />
    </div>
  );
}
