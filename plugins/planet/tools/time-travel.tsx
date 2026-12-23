import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { isWaiting } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { idOf } from './moments';
import type { Moment } from './moments';
import { MomentRow } from './moment-row';
import { Offers } from './offers';
import type { Dialog } from './planet-dialogs';
import { TravelActions } from './travel-actions';
import { useMoments } from './use-moments';
import type { LoadedMoments } from './use-moments';
import type { Planet } from './use-planet';
import { roomLeft } from './version-tasks';

// Drawing a picture runs the project, so only the newest few moments get one.
const MOST_PICTURES = 6;

type TravelProps = { planet: Planet; target: MyProject; ask: (dialog: Dialog) => void };

/** The moment the open project is at: the one gone back to, or else the newest on Planet. */
function findHere(target: MyProject, moments: readonly Moment[]): Moment | null {
  if (target.here !== null) return moments.find((moment) => idOf(moment) === target.here) ?? null;
  return moments.find((moment) => moment.kind === 'version') ?? null;
}

function WaitingNote({ planet, moments }: { planet: Planet; moments: readonly Moment[] }) {
  const waiting = moments.filter((moment) => moment.kind === 'draft').length;
  if (waiting === 0) return null;
  const words = planet.api.text
    .find('travel.waitingNote')
    .replace('{count}', String(waiting))
    .replace('{room}', String(roomLeft(waiting)));
  return <p className="planet-note">{words}</p>;
}

// What Time travel says above the path: when it shows only what was kept here, what waits, or that there is none.
function MomentNotes(props: {
  planet: Planet;
  target: MyProject;
  loaded: Extract<LoadedMoments, { kind: 'loaded' }>;
}): ReactNode {
  const { planet, target, loaded } = props;
  const find = (key: string) => planet.api.text.find(`travel.${key}`);
  return (
    <>
      {loaded.isKeptHere && !isWaiting(target) && <p className="planet-note">{find('failed')}</p>}
      <WaitingNote planet={planet} moments={loaded.moments} />
      {loaded.moments.length === 0 && <p className="planet-quiet">{find('empty')}</p>}
    </>
  );
}

function MomentList({ planet, target, ask }: TravelProps): ReactNode {
  const loaded = useMoments(planet, target);
  const find = (key: string) => planet.api.text.find(`travel.${key}`);
  if (loaded.kind === 'loading')
    return (
      <p className="planet-quiet" role="status">
        {find('loading')}
      </p>
    );
  const { moments } = loaded;
  const isOpenHere = target.project === planet.api.program.read().id;
  const here = isOpenHere ? findHere(target, moments) : null;
  return (
    <>
      <MomentNotes planet={planet} target={target} loaded={loaded} />
      <ol className="planet-path">
        {moments.map((moment, index) => (
          <MomentRow
            key={idOf(moment)}
            planet={planet}
            target={target}
            moment={moment}
            place={{
              isHere: moment === here,
              isNewest: index === 0,
              isOpenHere,
              hasPicture: index < MOST_PICTURES,
            }}
            ask={ask}
          />
        ))}
      </ol>
    </>
  );
}

/** Time travel for one project of mine: every saved moment, newest first, drawn as a path, with what it can do. */
export function TimeTravel({ planet, target, ask }: TravelProps): ReactNode {
  const find = (key: string) => planet.api.text.find(key);
  const { remixedFrom } = target;
  return (
    <aside className="planet-travel" aria-label={find('travel.title')}>
      <div className="planet-travel-head">
        <Icon name="layers" />
        <h3>{find('travel.title')}</h3>
      </div>
      <p className="planet-quiet">{find('travel.intro').replace('{title}', () => target.title)}</p>
      {remixedFrom !== null && (
        <p className="planet-remixed">
          <Icon name="loop" />
          {find('card.remixedFrom').replace('{title}', () => remixedFrom.title)}
        </p>
      )}
      <TravelActions planet={planet} target={target} ask={ask} />
      <MomentList planet={planet} target={target} ask={ask} />
      {!isWaiting(target) && <Offers planet={planet} target={target} />}
    </aside>
  );
}
