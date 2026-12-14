import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ToolProps } from '@rbs/plugin-api';
import type { MyProject } from '../planet-memory';
import { AskDialog } from './ask-dialog';
import { Explore } from './explore';
import { MyProjects } from './my-projects';
import type { NamedProject } from './planet-tasks';
import { PublishDialog } from './publish-dialog';
import { usePlanet } from './use-planet';
import type { Planet } from './use-planet';
import { useServerFeature } from './use-server-feature';
import './planet.css';

type Screen = 'explore' | 'mine';
const SCREENS: readonly Screen[] = ['explore', 'mine'];

/** The dialog open over the window, if any: publish (or update one of mine), report, or delete. */
type Dialog =
  | { kind: 'publish'; target: MyProject | null }
  | { kind: 'report'; project: NamedProject }
  | { kind: 'delete'; mine: MyProject };

type DialogProps = ToolProps & { planet: Planet; dialog: Dialog; close: () => void };

function OpenDialog({ api, planet, dialog, close }: DialogProps): ReactNode {
  if (dialog.kind !== 'publish') {
    const isReport = dialog.kind === 'report';
    const project = isReport ? dialog.project : dialog.mine;
    const act = () => {
      close();
      if (isReport) planet.report(project);
      else planet.remove(dialog.mine);
    };
    const words = isReport ? 'reportDialog' : 'deleteDialog';
    return (
      <AskDialog
        api={api}
        words={words}
        projectTitle={project.title}
        confirm={act}
        cancel={close}
      />
    );
  }
  const { remixOf } = planet.memory;
  const isRemix = dialog.target === null && remixOf?.project === api.program.read().id;
  return (
    <PublishDialog
      api={api}
      startTitle={dialog.target?.title ?? api.program.read().title}
      isUpdate={dialog.target !== null}
      remixTitle={isRemix ? remixOf.title : null}
      publish={(form) => {
        close();
        planet.publish(form, dialog.target);
      }}
      cancel={close}
    />
  );
}

type ToolbarProps = ToolProps & {
  planet: Planet;
  screen: Screen;
  choose: (screen: Screen) => void;
  askToPublish: () => void;
};

// Explore and My projects are two pressed-or-not buttons, so the keyboard reaches each one with Tab.
function PlanetToolbar({ api, planet, screen, choose, askToPublish }: ToolbarProps): ReactNode {
  return (
    <div role="toolbar" aria-label={api.text.find('title')} className="rbs-tool-row">
      {SCREENS.map((name) => (
        <button
          key={name}
          type="button"
          aria-pressed={screen === name}
          onClick={() => {
            choose(name);
          }}
        >
          {api.text.find(`screens.${name}`)}
        </button>
      ))}
      <button
        type="button"
        className="rbs-tool-main"
        disabled={planet.isBusy}
        onClick={askToPublish}
      >
        {api.text.find('publish')}
      </button>
    </div>
  );
}

type ScreenBodyProps = Pick<ToolProps, 'api'> & {
  planet: Planet;
  screen: Screen;
  ask: (dialog: Dialog) => void;
};

function ScreenBody({ api, planet, screen, ask }: ScreenBodyProps): ReactNode {
  if (screen === 'explore') {
    return (
      <Explore
        api={api}
        planet={planet}
        askToReport={(project) => {
          ask({ kind: 'report', project });
        }}
      />
    );
  }
  return (
    <MyProjects
      api={api}
      planet={planet}
      askToUpdate={(mine) => {
        ask({ kind: 'publish', target: mine });
      }}
      askToDelete={(mine) => {
        ask({ kind: 'delete', mine });
      }}
    />
  );
}

function PlanetScreens(props: ToolProps & { address: string }): ReactNode {
  const { api } = props;
  const planet = usePlanet(props, props.address);
  const [screen, setScreen] = useState<Screen>('explore');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const ask = (asked: Dialog | null) => () => {
    setDialog(asked);
  };
  return (
    <div className="rbs-tool-stack planet">
      <PlanetToolbar
        {...props}
        planet={planet}
        screen={screen}
        choose={setScreen}
        askToPublish={ask({ kind: 'publish', target: null })}
      />
      <p role="status" className="planet-message">
        {planet.message}
      </p>
      <ScreenBody api={api} planet={planet} screen={screen} ask={setDialog} />
      {dialog !== null && (
        <OpenDialog {...props} planet={planet} dialog={dialog} close={ask(null)} />
      )}
    </div>
  );
}

/** Planet: share projects online, and find, open and remix what others share. Off, it says why. */
export function PlanetView(props: ToolProps): ReactNode {
  const { api } = props;
  const { connection, checkAgain } = useServerFeature(api);
  if (connection.kind === 'on') return <PlanetScreens {...props} address={connection.address} />;
  return (
    <div className="rbs-tool-stack">
      <p role="status">
        {connection.kind === 'off' ? connection.words : api.text.find('checking')}
      </p>
      {connection.kind === 'off' && (
        <button type="button" onClick={checkAgain}>
          {api.text.find('tryAgain')}
        </button>
      )}
    </div>
  );
}
