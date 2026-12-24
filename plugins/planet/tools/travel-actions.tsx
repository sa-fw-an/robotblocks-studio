import type { ReactNode } from 'react';
import { readSession } from '../own-projects';
import { isWaiting } from '../planet-memory';
import type { MyProject } from '../planet-memory';
import { ActionButtons } from './action-buttons';
import type { Action } from './action-buttons';
import { CopyLink } from './copy-link';
import type { Dialog } from './planet-dialogs';
import type { Planet } from './use-planet';

type ActionsProps = { planet: Planet; target: MyProject; ask: (dialog: Dialog) => void };

// The main action: Save this moment for the project open now, else Open it.
function mainAction({ planet, target, ask }: ActionsProps): Action {
  const find = (key: string) => planet.api.text.find(`travel.${key}`);
  if (target.project === planet.api.program.read().id) {
    return {
      words: find('saveMoment'),
      icon: 'bookmark',
      look: 'is-primary',
      act: () => {
        ask({ kind: 'moment', target, then: null });
      },
    };
  }
  const open = { repoName: target.repoName, title: target.title };
  return {
    words: planet.api.text.find('mineList.open'),
    icon: 'folder',
    look: 'is-primary',
    isDisabled: isWaiting(target),
    act: () => {
      planet.open(open);
    },
  };
}

// Share on Planet, or Hide once it is shown; a remix may also offer its changes to the original.
function shareActions({ planet, target, ask }: ActionsProps): Action[] {
  const find = (key: string) => planet.api.text.find(`travel.${key}`);
  const hide = () => {
    planet.hide(target);
  };
  const share = () => {
    ask({ kind: 'share', target });
  };
  const offer = () => {
    ask({ kind: 'offer', target });
  };
  const shown: Action = target.isShown
    ? { words: find('hide'), icon: 'hide', act: hide }
    : { words: find('share'), icon: 'share', act: share };
  // An offer sends the open project, so that must be this remix.
  const isOpenHere = target.project === planet.api.program.read().id;
  if (target.remixedFrom === null || !isOpenHere) return [shown];
  return [{ words: find('offer'), icon: 'send', act: offer }, shown];
}

// A duplicate is a remix of my own project: a second repo of mine, with every saved moment.
function moreActions({ planet, target, ask }: ActionsProps): Action[] {
  const find = (key: string) => planet.api.text.find(`travel.${key}`);
  const edit = () => {
    if (readSession(planet.state) === undefined) planet.state.askToSignIn(null);
    else ask({ kind: 'details', target });
  };
  const branch = () => {
    ask({ kind: 'branch', target });
  };
  const duplicate = () => {
    planet.remix(target, true);
  };
  const download = () => {
    planet.download(target);
  };
  const deleteIt = () => {
    ask({ kind: 'delete', target });
  };
  return [
    { words: find('edit'), icon: 'pen', look: 'is-quiet', act: edit },
    { words: find('branch'), icon: 'branch', look: 'is-quiet', act: branch },
    { words: find('duplicate'), icon: 'duplicate', look: 'is-quiet', act: duplicate },
    { words: find('download'), icon: 'download', look: 'is-quiet', act: download },
    { words: find('delete'), icon: 'trash', look: 'is-quiet', act: deleteIt },
  ];
}

// Sharing and the rest wait until the project is made on Planet.
function otherActions(props: ActionsProps): Action[] {
  const { planet, target, ask } = props;
  if (isWaiting(target)) {
    const remove = () => {
      ask({ kind: 'remove', target, moment: null });
    };
    const words = planet.api.text.find('removeProjectDialog.confirm');
    return [{ words, icon: 'trash', look: 'is-quiet', act: remove }];
  }
  return [...shareActions(props), ...moreActions(props)];
}

/** What Time travel can do for a project of mine: save a moment or open it, share or hide it, and more. */
export function TravelActions(props: ActionsProps): ReactNode {
  const { planet, target } = props;
  const isOpenHere = target.project === planet.api.program.read().id;
  return (
    <>
      {!isOpenHere && <p className="planet-note">{planet.api.text.find('travel.notOpen')}</p>}
      <ActionButtons
        className="planet-travel-actions"
        label={target.title}
        actions={[mainAction(props), ...otherActions(props)]}
        isBusy={planet.isBusy}
      />
      {target.isShown && (
        <>
          <CopyLink planet={planet} repoName={target.repoName} />
          <p className="planet-quiet">{planet.api.text.find('travel.hideNote')}</p>
        </>
      )}
    </>
  );
}
