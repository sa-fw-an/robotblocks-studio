import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import { Icon, IconButton, useFocusReturn } from '@rbs/plugin-api';
import { findTracked } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { Explore } from './explore';
import { MyProjects } from './my-projects';
import type { MineAsks } from './my-projects';
import type { Dialog } from './planet-dialogs';
import { Segmented } from './segmented';
import { trapTab } from './trap-tab';
import type { Planet } from './use-planet';

type PageProps = { planet: Planet; screen: 'explore' | 'mine'; ask: (dialog: Dialog) => void };

// The main action for the open project: start tracking it, or save this moment once it is tracked.
function ProjectAction({ planet, ask }: Omit<PageProps, 'screen'>): ReactNode {
  const tracked = findTracked(planet.memory, planet.api.program.read().id);
  const find = (key: string) => planet.api.text.find(key);
  const press = () => {
    ask(
      tracked === undefined
        ? { kind: 'publish', target: null }
        : { kind: 'moment', target: tracked },
    );
  };
  return (
    <button
      type="button"
      className="planet-button is-primary"
      disabled={planet.isBusy}
      onClick={press}
    >
      <Icon name={tracked === undefined ? 'share' : 'bookmark'} />
      {tracked === undefined ? find('menu.startTracking') : find('menu.saveMoment')}
    </button>
  );
}

function PageHeader({ planet, screen, ask, titleId }: PageProps & { titleId: string }): ReactNode {
  const find = (key: string) => planet.api.text.find(key);
  return (
    <header className="planet-page-header">
      <div className="planet-brand">
        <span className="planet-brand-mark" aria-hidden="true">
          <Icon name="globe" />
        </span>
        <div>
          <h2 id={titleId}>{find('title')}</h2>
          <p>{find('page.subtitle')}</p>
        </div>
      </div>
      <Segmented
        label={find('page.screens')}
        segments={[
          { value: 'explore', words: find('screens.explore') },
          { value: 'mine', words: find('screens.mine') },
        ]}
        chosen={screen}
        choose={(next) => {
          planet.hush();
          planet.state.show(next);
        }}
      />
      <div className="planet-page-end">
        <ProjectAction planet={planet} ask={ask} />
        <IconButton
          icon="close"
          label={find('page.close')}
          onClick={() => {
            planet.state.show('nothing');
          }}
        />
      </div>
    </header>
  );
}

// Escape closes the page; it must not also stop the program.
function pressPageKey(event: KeyboardEvent<HTMLElement>, planet: Planet): void {
  trapTab(event);
  if (event.key !== 'Escape') return;
  event.preventDefault();
  event.stopPropagation();
  planet.state.show('nothing');
}

// What My projects' buttons open.
function mineAsks(ask: PageProps['ask']): MineAsks {
  return {
    startTracking: () => {
      ask({ kind: 'publish', target: null });
    },
    update: (mine: MyProject) => {
      ask({ kind: 'publish', target: mine });
    },
    remove: (mine: MyProject) => {
      ask({ kind: 'delete', mine });
    },
    timeTravel: (mine: MyProject) => {
      ask({ kind: 'history', target: mine });
    },
  };
}

function PageBody({ planet, screen, ask }: PageProps): ReactNode {
  return (
    <div className="planet-page-body">
      <div className="planet-page-inner">
        <p role="status" className="planet-status">
          {planet.message}
        </p>
        {screen === 'explore' ? (
          <Explore
            api={planet.api}
            planet={planet}
            show={(project) => {
              ask({ kind: 'viewer', project });
            }}
          />
        ) : (
          <MyProjects planet={planet} asks={mineAsks(ask)} />
        )}
      </div>
    </div>
  );
}

/** The Planet page over the whole window: Explore everyone's projects, or My projects, with the open project's main action. */
export function PlanetPage({ planet, screen, ask }: PageProps): ReactNode {
  const titleId = useId();
  const page = useRef<HTMLElement>(null);
  useFocusReturn();
  useEffect(() => {
    page.current?.focus();
  }, []);
  return (
    <section
      ref={page}
      className="planet-page"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(event) => {
        pressPageKey(event, planet);
      }}
    >
      <PageHeader planet={planet} screen={screen} ask={ask} titleId={titleId} />
      <PageBody planet={planet} screen={screen} ask={ask} />
    </section>
  );
}
