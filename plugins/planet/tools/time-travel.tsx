import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import type { History, Version } from '../planet-answers';
import { fetchHistory } from '../planet-calls';
import type { MyProject } from '../planet-memory';
import { ActionButtons } from './action-buttons';
import type { Action } from './action-buttons';
import { EmptyState } from './empty-state';
import { sayWhen } from './relative-time';
import { Sheet } from './sheet';
import type { Planet } from './use-planet';

type TimeTravelProps = {
  planet: Planet;
  target: MyProject;
  close: () => void;
  // Go back asks first when the project has changes not saved as a moment.
  askToGoBack: (version: Version) => void;
};

type Loaded =
  { kind: 'loading' } | { kind: 'failed'; problem: string } | { kind: 'loaded'; history: History };

function useHistory(planet: Planet, id: string): Loaded {
  const [loaded, setLoaded] = useState<Loaded>({ kind: 'loading' });
  useEffect(() => {
    let isShown = true;
    void fetchHistory(planet.server, id).then((answer) => {
      if (!isShown) return;
      setLoaded(
        answer.isOk
          ? { kind: 'loaded', history: answer.value }
          : { kind: 'failed', problem: answer.problem },
      );
    });
    return () => {
      isShown = false;
    };
  }, [planet.server, id]);
  return loaded;
}

type MomentProps = TimeTravelProps & { version: Version; isNewest: boolean };

// Open opens the version as a file; Go back asks first when the project has changes.
function momentActions({ planet, target, version, askToGoBack }: MomentProps): Action[] {
  const find = (key: string) => planet.api.text.find(`history.${key}`);
  const number = String(version.number);
  const open = () => {
    planet.openVersion(target, version.number);
  };
  const goBack = () => {
    askToGoBack(version);
  };
  return [
    {
      words: find('open'),
      look: 'is-small',
      label: find('openLabel').replace('{number}', number),
      act: open,
    },
    {
      words: find('goBack'),
      look: 'is-small is-soft',
      icon: 'undo',
      label: find('goBackLabel').replace('{number}', number),
      act: goBack,
    },
  ];
}

// The first version has no message: it is where the project started.
function Moment(props: MomentProps): ReactNode {
  const { planet, version, isNewest } = props;
  const find = (key: string) => planet.api.text.find(`history.${key}`);
  const number = String(version.number);
  const message = version.message === '' ? find('start') : version.message;
  const actions = momentActions(props);
  return (
    <li className={isNewest ? 'planet-moment is-newest' : 'planet-moment'}>
      <span className="planet-moment-dot" aria-hidden="true" />
      <div className="planet-moment-card">
        <div className="planet-moment-head">
          <h3>{message}</h3>
          {isNewest && <span className="planet-badge">{find('newest')}</span>}
        </div>
        <p className="planet-moment-meta">
          <span>{find('version').replace('{number}', number)}</span>
          <span>{sayWhen(planet.api, version.created)}</span>
        </p>
        <ActionButtons
          className="planet-moment-actions"
          label={message}
          actions={actions}
          isBusy={planet.isBusy}
        />
      </div>
    </li>
  );
}

function Moments(props: TimeTravelProps & { loaded: Loaded }): ReactNode {
  const { planet, loaded } = props;
  const find = (key: string) => planet.api.text.find(key);
  if (loaded.kind === 'loading')
    return (
      <p className="planet-quiet" role="status">
        {find('history.loading')}
      </p>
    );
  if (loaded.kind === 'failed')
    return <EmptyState icon="alert" title={find('history.failed')} text={find(loaded.problem)} />;
  const { project, versions } = loaded.history;
  return (
    <>
      {project.remixedFromTitle !== null && (
        <p className="planet-remixed">
          <Icon name="loop" />
          {find('card.remixedFrom').replace('{title}', project.remixedFromTitle)}
        </p>
      )}
      <ol className="planet-path">
        {versions.map((version, index) => (
          <Moment key={version.number} {...props} version={version} isNewest={index === 0} />
        ))}
      </ol>
    </>
  );
}

/** Time travel: every saved version of a project of mine, newest first, drawn as a path, to open or go back to. */
export function TimeTravel(props: TimeTravelProps): ReactNode {
  const { planet, target } = props;
  const loaded = useHistory(planet, target.id);
  return (
    <Sheet
      title={planet.api.text.find('history.title')}
      subtitle={target.title}
      closeLabel={planet.api.text.find('history.close')}
      close={props.close}
      place="end"
    >
      <div className="planet-sheet-body">
        <Moments {...props} loaded={loaded} />
      </div>
    </Sheet>
  );
}
