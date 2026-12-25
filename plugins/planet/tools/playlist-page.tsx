import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { leavePlaylist, linkToPlaylist } from '../planet-address';
import type { Playlist } from '../read-playlists';
import { ActionButtons } from './action-buttons';
import type { Action } from './action-buttons';
import { CopyLink } from './copy-link';
import { EmptyState, LoadingCards } from './empty-state';
import { ExploreProblem } from './explore-problem';
import type { Dialog } from './planet-dialogs';
import { PlaylistRow } from './playlist-row';
import { NO_PLAYLIST } from './playlist-tasks';
import { MakerLine } from './project-card';
import { QrCodeButton } from './qr-code-button';
import { useKeptFocus } from './use-kept-focus';
import type { Planet } from './use-planet';
import { usePlaylist } from './use-playlist';
import type { ChangeList } from './use-playlist';

type PageProps = {
  planet: Planet;
  ask: (dialog: Dialog) => void;
  showMaker: (username: string) => void;
};
type ShownProps = PageProps & { playlist: Playlist; change: ChangeList };

function isMine({ planet, playlist }: Pick<ShownProps, 'planet' | 'playlist'>): boolean {
  return planet.memory.account?.username === playlist.maker;
}

function ownerActions({ planet, playlist, ask }: ShownProps): Action[] {
  const find = (key: string) => planet.api.text.find(`playlists.${key}`);
  const { id, name, description } = playlist;
  return [
    {
      words: find('edit'),
      look: 'is-quiet',
      act: () => {
        ask({ kind: 'playlistWords', playlistId: id, start: { name, description } });
      },
    },
    {
      words: find('delete'),
      look: 'is-quiet',
      act: () => {
        ask({ kind: 'deletePlaylist', playlist });
      },
    },
  ];
}

function reportAction({ planet, playlist, ask }: ShownProps): Action {
  const isReported = planet.memory.reported.includes(playlist.id);
  return {
    words: planet.api.text.find(isReported ? 'viewer.reported' : 'viewer.report'),
    look: 'is-quiet',
    isDisabled: isReported,
    act: () => {
      ask({ kind: 'reportPlaylist', playlist });
    },
  };
}

function PlaylistHead(props: ShownProps): ReactNode {
  const { planet, playlist, showMaker } = props;
  const find = (key: string) => planet.api.text.find(`playlists.${key}`);
  const link = linkToPlaylist(playlist.id);
  return (
    <header className="planet-playlist-head">
      <h3>{playlist.name}</h3>
      <p className="planet-facts">
        <MakerLine
          planet={planet}
          project={{ maker: playlist.maker, hasMakerPage: true }}
          showMaker={showMaker}
        />
        <span>{find('count').replace('{count}', String(playlist.projectCount))}</span>
      </p>
      {playlist.description !== '' && <p className="planet-viewer-text">{playlist.description}</p>}
      <div className="planet-action-line">
        <CopyLink planet={planet} link={link} />
        <QrCodeButton planet={planet} link={link} title={playlist.name} />
        <ActionButtons
          className="planet-action-row"
          label={playlist.name}
          actions={isMine(props) ? ownerActions(props) : [reportAction(props)]}
          isBusy={planet.isBusy}
        />
      </div>
    </header>
  );
}

// What only its maker is told: that it is hidden, or that some of its projects are not shared now.
function OwnerNotes({ planet, playlist, change }: ShownProps): ReactNode {
  const find = (key: string) => planet.api.text.find(`playlists.${key}`);
  const count = playlist.notShownCount;
  return (
    <>
      {playlist.isHidden && <p className="planet-note">{find('hiddenNote')}</p>}
      {count > 0 && (
        <p className="planet-note planet-signed-out">
          <span>{find('notShown').replace('{count}', String(count))}</span>
          <button
            type="button"
            className="planet-button is-small"
            onClick={(event) => {
              // This button goes away, so the page takes the focus and Escape still works.
              event.currentTarget.closest<HTMLElement>('.planet-page')?.focus();
              change(
                () => ({ kind: 'removeNotShown' }),
                () => undefined,
              );
            }}
          >
            {find('removeNotShown')}
          </button>
        </p>
      )}
    </>
  );
}

type ArrangeProps = {
  planet: Planet;
  isArranging: boolean;
  setArranging: (isArranging: boolean) => void;
};

// Shows each project's moves, so the list stays calm until its maker wants to change it.
function ArrangeButton({ planet, isArranging, setArranging }: ArrangeProps): ReactNode {
  return (
    <button
      type="button"
      className="planet-button"
      aria-pressed={isArranging}
      onClick={() => {
        setArranging(!isArranging);
      }}
    >
      <Icon name={isArranging ? 'check' : 'expandAll'} />
      {planet.api.text.find(isArranging ? 'playlists.arrangeDone' : 'playlists.arrange')}
    </button>
  );
}

function PlaylistProjects(props: ShownProps): ReactNode {
  const { planet, playlist, change, ask } = props;
  const [isArranging, setArranging] = useState(false);
  const find = (key: string) => planet.api.text.find(`playlists.${key}`);
  const { list, keepFocus } = useKeptFocus(playlist.projects);
  const { projects } = playlist;
  if (projects.length === 0) {
    const words = isMine(props) ? 'noProjectsYet' : 'noProjects';
    return <EmptyState icon="layers" title={find('noProjectsTitle')} text={find(words)} />;
  }
  const changeAndKeep: ChangeList = (plan, whenDone) => {
    keepFocus();
    change(plan, whenDone);
  };
  return (
    <>
      {isMine(props) && (
        <ArrangeButton planet={planet} isArranging={isArranging} setArranging={setArranging} />
      )}
      <ol ref={list} className="planet-rows">
        {projects.map((project, place) => (
          <PlaylistRow
            key={project.repoName}
            planet={planet}
            project={project}
            place={place}
            count={projects.length}
            show={() => {
              ask({ kind: 'viewer', project, among: projects });
            }}
            change={isArranging && isMine(props) ? changeAndKeep : undefined}
          />
        ))}
      </ol>
    </>
  );
}

function ShownPlaylist(props: PageProps & { id: string }): ReactNode {
  const { planet, id } = props;
  const find = (key: string) => planet.api.text.find(`playlists.${key}`);
  const { answer, tryAgain, change } = usePlaylist(planet, id);
  if (answer === null) return <LoadingCards label={find('loadingOne')} />;
  if (!answer.isOk && answer.problem === NO_PLAYLIST) {
    return <EmptyState icon="layers" title={find('goneTitle')} text={find('gone')} />;
  }
  if (!answer.isOk) {
    return (
      <ExploreProblem
        planet={planet}
        problem={answer.problem}
        failedTitle="playlists.oneFailed"
        tryAgain={tryAgain}
      />
    );
  }
  const shown = { ...props, playlist: answer.value, change };
  return (
    <>
      <PlaylistHead {...shown} />
      <OwnerNotes {...shown} />
      <PlaylistProjects {...shown} />
    </>
  );
}

/** One playlist: its name, maker and link, and its projects in order. Its maker can also change it here. */
export function PlaylistPage(props: PageProps): ReactNode {
  const { planet } = props;
  const id = planet.playlist;
  if (id === null) return null;
  return (
    <div className="planet-playlist">
      <button
        type="button"
        className="planet-button is-quiet planet-playlist-back"
        onClick={() => {
          leavePlaylist(planet.state);
        }}
      >
        <Icon name="previous" />
        {planet.api.text.find('playlists.back')}
      </button>
      {/* Signing in shows its maker more, and another playlist starts afresh. */}
      <ShownPlaylist key={`${id} ${planet.memory.account?.token ?? ''}`} {...props} id={id} />
    </div>
  );
}
