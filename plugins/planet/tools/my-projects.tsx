import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { SharedProject } from '../planet-answers';
import { fetchHistory } from '../planet-calls';
import type { MyProject } from '../planet-memory';
import { ActionButtons } from './action-buttons';
import type { Action } from './action-buttons';
import { EmptyState } from './empty-state';
import { ProjectPicture } from './project-picture';
import { sayWhen } from './relative-time';
import type { Planet } from './use-planet';

/** What My projects can ask for: Start tracking, update one with the open project, delete one, or its Time travel. */
export type MineAsks = {
  startTracking: () => void;
  update: (mine: MyProject) => void;
  remove: (mine: MyProject) => void;
  timeTravel: (mine: MyProject) => void;
};

type CardProps = { planet: Planet; mine: MyProject; asks: MineAsks };

// The project as Planet shows it now, for its picture and history. Undefined while it loads or when it is gone.
// It is asked again each time a task ends, so a saved moment shows in its count.
function useShared(planet: Planet, id: string): SharedProject | undefined {
  const [shared, setShared] = useState<SharedProject>();
  useEffect(() => {
    let isShown = true;
    void fetchHistory(planet.server, id).then((answer) => {
      if (isShown && answer.isOk) setShared(answer.value.project);
    });
    return () => {
      isShown = false;
    };
  }, [planet.server, id, planet.isBusy]);
  return shared;
}

function MineFacts({ planet, shared }: { planet: Planet; shared: SharedProject | undefined }) {
  if (shared === undefined) return null;
  const versions = planet.api.text
    .find('viewer.versions')
    .replace('{count}', String(shared.versions));
  return (
    <p className="planet-card-meta">
      <span className="planet-meta-item">
        <Icon name="layers" />
        {versions}
      </span>
      <span>{sayWhen(planet.api, shared.updated)}</span>
    </p>
  );
}

function MineActions({ planet, mine, asks }: CardProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`mineList.${key}`);
  const withMine = (act: (mine: MyProject) => void) => () => {
    act(mine);
  };
  const actions: Action[] = [
    { words: find('open'), act: withMine(planet.open) },
    { words: find('timeTravel'), act: withMine(asks.timeTravel) },
    { words: find('update'), act: withMine(asks.update) },
    { words: find('delete'), look: 'is-quiet is-danger', act: withMine(asks.remove) },
  ];
  return (
    <ActionButtons
      className="planet-card-actions"
      label={mine.title}
      actions={actions}
      isBusy={planet.isBusy}
    />
  );
}

function MineCard({ planet, mine, asks }: CardProps): ReactNode {
  const titleId = useId();
  const shared = useShared(planet, mine.id);
  const find = (key: string) => planet.api.text.find(key);
  const isOpenHere = mine.project === planet.api.program.read().id;
  return (
    <li className="planet-card is-mine" aria-labelledby={titleId}>
      <ProjectPicture
        thumbnail={shared?.thumbnail ?? null}
        alt={find('card.pictureAlt').replace('{title}', mine.title)}
        noPicture={find('card.noPicture')}
      />
      <div className="planet-card-body">
        <h3 id={titleId}>{mine.title}</h3>
        {isOpenHere && <p className="planet-badge">{find('mineList.openHere')}</p>}
        <MineFacts planet={planet} shared={shared} />
        <MineActions planet={planet} mine={mine} asks={asks} />
      </div>
    </li>
  );
}

/** The projects this browser published: open one, see its Time travel, update it with the open project, or delete it. */
export function MyProjects({ planet, asks }: { planet: Planet; asks: MineAsks }): ReactNode {
  const find = (key: string) => planet.api.text.find(`mineList.${key}`);
  if (planet.memory.mine.length === 0) {
    return (
      <EmptyState icon="folder" title={find('emptyTitle')} text={find('empty')}>
        <button type="button" className="planet-button is-primary" onClick={asks.startTracking}>
          <Icon name="share" />
          {find('startTracking')}
        </button>
      </EmptyState>
    );
  }
  return (
    <ul className="planet-grid">
      {planet.memory.mine.map((mine) => (
        <MineCard key={mine.id} planet={planet} mine={mine} asks={asks} />
      ))}
    </ul>
  );
}
