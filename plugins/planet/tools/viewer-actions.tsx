import { useState } from 'react';
import type { ReactNode } from 'react';
import { Icon } from '@rbs/plugin-api';
import { likeProject } from '../explore-calls';
import type { SharedProject } from '../read-projects';
import { ActionButtons } from './action-buttons';
import type { Action } from './action-buttons';
import { linkToProject } from '../open-link';
import { CopyLink } from './copy-link';
import { QrCodeButton } from './qr-code-button';
import type { Planet } from './use-planet';

type ActionsProps = {
  planet: Planet;
  project: SharedProject;
  close: () => void;
  askToReport: () => void;
  addToPlaylist: () => void;
};

// A like counts once for this browser's anonymous id; the count shown is the server's answer.
function useLike(planet: Planet, project: SharedProject) {
  const [likes, setLikes] = useState(project.likes);
  const isLiked = planet.memory.liked.includes(project.repoName);
  const toggle = async () => {
    const like = { repoName: project.repoName, userId: planet.memory.userId, like: !isLiked };
    const answer = await likeProject(planet.server, like);
    if (!answer.isOk) {
      planet.say(answer.problem);
      return;
    }
    setLikes(answer.value);
    planet.state.remember((memory) => ({
      ...memory,
      liked: like.like
        ? [...memory.liked, project.repoName]
        : memory.liked.filter((name) => name !== project.repoName),
    }));
  };
  return { likes, isLiked, toggle };
}

function LikeButton({ planet, project }: Pick<ActionsProps, 'planet' | 'project'>): ReactNode {
  const { likes, isLiked, toggle } = useLike(planet, project);
  const find = (key: string) => planet.api.text.find(`viewer.${key}`);
  return (
    <button
      type="button"
      className="planet-button"
      aria-pressed={isLiked}
      onClick={() => void toggle()}
    >
      <Icon name={isLiked ? 'check' : 'plus'} />
      {find(isLiked ? 'liked' : 'like')}
      <span className="planet-like-count">{likes}</span>
    </button>
  );
}

// Remix and Open close the viewer first, so the app's own "Replace or merge?" shows over the window.
function closeThen(close: () => void, act: () => void): () => void {
  return () => {
    close();
    act();
  };
}

// Remix, the one main action, then Open.
function mainActions({ planet, project, close }: ActionsProps): Action[] {
  const find = (key: string) => planet.api.text.find(`viewer.${key}`);
  const then = (act: () => void) => closeThen(close, act);
  return [
    {
      words: find('remix'),
      icon: 'loop',
      look: 'is-primary',
      act: then(() => {
        planet.remix(project, false);
      }),
    },
    {
      words: find('open'),
      icon: 'folder',
      act: then(() => {
        planet.open(project);
      }),
    },
  ];
}

// The quiet ones: Remix with its history, and Report.
function quietActions({ planet, project, close, askToReport }: ActionsProps): Action[] {
  const find = (key: string) => planet.api.text.find(`viewer.${key}`);
  const then = (act: () => void) => closeThen(close, act);
  const isReported = planet.memory.reported.includes(project.repoName);
  return [
    {
      words: find('remixHistory'),
      look: 'is-quiet',
      act: then(() => {
        planet.remix(project, true);
      }),
    },
    {
      words: find(isReported ? 'reported' : 'report'),
      look: 'is-quiet',
      isDisabled: isReported,
      act: askToReport,
    },
  ];
}

// Download, and Add to playlist while the server has playlists.
function keepActions({ planet, project, addToPlaylist }: ActionsProps): Action[] {
  const find = (key: string) => planet.api.text.find(`viewer.${key}`);
  const download = () => {
    planet.download(project);
  };
  const downloading: Action = { words: find('download'), icon: 'download', act: download };
  if (!planet.hasPlaylists) return [downloading];
  return [downloading, { words: find('addToPlaylist'), icon: 'layers', act: addToPlaylist }];
}

/** The viewer's buttons, one row each: Remix, Open and Like; Copy link, Show QR code, Download and Add to playlist;
 * then the quiet ones. */
export function ViewerActions(props: ActionsProps): ReactNode {
  const link = linkToProject(props.project.repoName);
  return (
    <div className="planet-viewer-actions">
      <ActionButtons
        className="planet-action-row"
        label={props.project.title}
        actions={mainActions(props)}
        isBusy={props.planet.isBusy}
      />
      <LikeButton planet={props.planet} project={props.project} />
      <div className="planet-action-line">
        <CopyLink planet={props.planet} link={link} />
        <QrCodeButton planet={props.planet} link={link} title={props.project.title} />
        <ActionButtons
          className="planet-action-row"
          label={props.project.title}
          actions={keepActions(props)}
          isBusy={props.planet.isBusy}
        />
      </div>
      <ActionButtons
        className="planet-action-row is-end"
        label={props.project.title}
        actions={quietActions(props)}
        isBusy={props.planet.isBusy}
      />
    </div>
  );
}
