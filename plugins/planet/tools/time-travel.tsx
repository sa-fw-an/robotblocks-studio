import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { isWaiting } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { NO_ANSWER } from '../planet-request';
import { findHere, idOf } from './moments';
import type { Moment } from './moments';
import { MomentRow } from './moment-row';
import { Offers } from './offers';
import type { Dialog } from './planet-dialogs';
import { TravelActions } from './travel-actions';
import { useMoments } from './use-moments';
import type { LoadedMoments } from './use-moments';
import type { Planet } from './use-planet';
import { roomLeft } from './version-tasks';

// A long history shows a few moments at a time.
const MOMENTS_AT_A_TIME = 6;

type TravelProps = { planet: Planet; target: MyProject; ask: (dialog: Dialog) => void };

function WaitingNote({ planet, moments }: { planet: Planet; moments: readonly Moment[] }) {
  const waiting = moments.filter((moment) => moment.kind === 'draft').length;
  if (waiting === 0) return null;
  const words = planet.api.text
    .find('travel.waitingNote')
    .replace('{count}', String(waiting))
    .replace('{room}', String(roomLeft(waiting)));
  return <p className="planet-note">{words}</p>;
}

// Why the list may miss moments. Only a server that did not answer is one that can't be reached.
function problemWords(planet: Planet, problem: string): string {
  const find = (key: string) => planet.api.text.find(key);
  return problem === NO_ANSWER ? find('travel.failed') : `${find(problem)} ${find('travel.kept')}`;
}

// What Time travel says above the path: when it shows only what was kept here, what waits, or that there is none.
function MomentNotes(props: {
  planet: Planet;
  loaded: Extract<LoadedMoments, { kind: 'loaded' }>;
}): ReactNode {
  const { planet, loaded } = props;
  const { moments, problem } = loaded;
  return (
    <>
      {problem !== null && <p className="planet-note">{problemWords(planet, problem)}</p>}
      <WaitingNote planet={planet} moments={moments} />
      {problem === null && moments.length === 0 && (
        <p className="planet-quiet">{planet.api.text.find('travel.empty')}</p>
      )}
    </>
  );
}

// The newest few moments, and more with each press of Show more. The one the project is at always shows.
function useAFewFirst(moments: readonly Moment[], here: Moment | null) {
  const [most, setMost] = useState(MOMENTS_AT_A_TIME);
  const path = useRef<HTMLOListElement>(null);
  const firstNew = useRef<number | null>(null);
  const shown = moments.slice(0, Math.max(most, moments.findIndex((each) => each === here) + 1));
  // Show more moves down or goes away, so the focus goes to the first moment it brought.
  useEffect(() => {
    if (firstNew.current === null) return;
    path.current?.children[firstNew.current]?.querySelector('button')?.focus();
    firstNew.current = null;
  }, [most]);
  const showMore = () => {
    firstNew.current = shown.length;
    setMost(shown.length + MOMENTS_AT_A_TIME);
  };
  return { path, shown, showMore };
}

type PathProps = TravelProps & { moments: readonly Moment[] };

// The moments as a path, newest first, with Show more under a long one.
function MomentPath({ planet, target, ask, moments }: PathProps): ReactNode {
  const isOpenHere = target.project === planet.api.program.read().id;
  const here = isOpenHere ? findHere(target.here, moments) : null;
  const { path, shown, showMore } = useAFewFirst(moments, here);
  return (
    <>
      <ol ref={path} className="planet-path">
        {shown.map((moment, index) => (
          <MomentRow
            key={idOf(moment)}
            planet={planet}
            target={target}
            moment={moment}
            place={{ isHere: moment === here, isNewest: index === 0, isOpenHere }}
            ask={ask}
          />
        ))}
      </ol>
      {moments.length > shown.length && (
        <button type="button" className="planet-button is-small" onClick={showMore}>
          {planet.api.text.find('find.more')}
        </button>
      )}
    </>
  );
}

function MomentList(props: TravelProps): ReactNode {
  const { planet, target } = props;
  const loaded = useMoments(planet, target);
  if (loaded.kind === 'loading')
    return (
      <p className="planet-quiet" role="status">
        {planet.api.text.find('travel.loading')}
      </p>
    );
  return (
    <>
      <MomentNotes planet={planet} loaded={loaded} />
      <MomentPath {...props} moments={loaded.moments} />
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
