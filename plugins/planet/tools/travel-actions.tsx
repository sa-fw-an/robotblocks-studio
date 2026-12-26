import type { ReactNode } from 'react';
import { readSession } from '../own-projects';
import { linkToProject } from '../open-link';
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

function shareAction({ planet, target, ask }: ActionsProps): Action {
  const share = () => {
    ask({ kind: 'share', target });
  };
  return { words: planet.api.text.find('travel.share'), icon: 'share', act: share };
}

// A remix may offer its changes to the original. An offer sends the open project, so that must be this remix.
function offerActions({ planet, target, ask }: ActionsProps): Action[] {
  if (target.remixedFrom === null || target.project !== planet.api.program.read().id) return [];
  const offer = () => {
    ask({ kind: 'offer', target });
  };
  return [
    { words: planet.api.text.find('travel.offer'), icon: 'send', look: 'is-quiet', act: offer },
  ];
}

// What ends something, last: Remove from Planet for a shared one, and Delete.
function endActions({ planet, target, ask }: ActionsProps): Action[] {
  const find = (key: string) => planet.api.text.find(`travel.${key}`);
  const hide = () => {
    ask({ kind: 'hide', target });
  };
  const deleteIt = () => {
    ask({ kind: 'delete', target });
  };
  const forGood: Action = { words: find('delete'), icon: 'trash', look: 'is-quiet', act: deleteIt };
  if (!target.isShown) return [forGood];
  return [{ words: find('hide'), icon: 'hide', look: 'is-quiet', act: hide }, forGood];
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
  return [
    { words: find('edit'), icon: 'pen', look: 'is-quiet', act: edit },
    { words: find('branch'), icon: 'branch', look: 'is-quiet', act: branch },
    { words: find('duplicate'), icon: 'duplicate', look: 'is-quiet', act: duplicate },
    { words: find('download'), icon: 'download', look: 'is-quiet', act: download },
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
  return [...offerActions(props), ...moreActions(props), ...endActions(props)];
}

/** What Time travel can do for a project of mine: the two main things side by side, then the rest in two columns. */
export function TravelActions(props: ActionsProps): ReactNode {
  const { planet, target } = props;
  const isOpenHere = target.project === planet.api.program.read().id;
  const canShare = !target.isShown && !isWaiting(target);
  return (
    <div className="planet-travel-does" role="group" aria-label={target.title}>
      {!isOpenHere && <p className="planet-note">{planet.api.text.find('travel.notOpen')}</p>}
      <div className="planet-travel-main">
        <ActionButtons
          className="planet-travel-actions"
          actions={canShare ? [mainAction(props), shareAction(props)] : [mainAction(props)]}
          isBusy={planet.isBusy}
        />
        {target.isShown && <CopyLink planet={planet} link={linkToProject(target.repoName)} />}
      </div>
      <ActionButtons
        className="planet-travel-more"
        actions={otherActions(props)}
        isBusy={planet.isBusy}
      />
    </div>
  );
}
