import type { ReactNode } from 'react';
import { useSeen } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { MyProject } from '../planet-memory';
import type { MomentLook } from '../planet-state';
import { isStart } from '../read-versions';
import { ActionButtons } from './action-buttons';
import type { Action } from './action-buttons';
import { createdOf, messageOf } from './moments';
import type { Moment } from './moments';
import type { Dialog } from './planet-dialogs';
import { BlocksImage, NoBlocks } from './project-blocks';
import { ProjectPicture } from './project-picture';
import { sayWhen } from './relative-time';
import { useMomentLook } from './use-picture';
import type { Planet } from './use-planet';

/** Where one row sits on the path, and what it may do. */
type RowPlace = {
  isHere: boolean;
  isNewest: boolean;
  // Only the project open now can go back to one of its moments.
  isOpenHere: boolean;
};

type RowProps = {
  planet: Planet;
  target: MyProject;
  moment: Moment;
  place: RowPlace;
  // Undo my changes and Remove ask first, in a dialog, and so does Go back when there are unsaved changes.
  ask: (dialog: Dialog) => void;
};

/** The words for a moment: its message, or "Where it started" for the first files. */
export function wordsOf(planet: Planet, moment: Moment): string {
  const isFirst = moment.kind === 'version' && isStart(moment.version);
  if (isFirst || messageOf(moment).trim() === '') return planet.api.text.find('travel.start');
  return messageOf(moment);
}

function removeAction({ planet, target, moment, ask }: RowProps): Action {
  const words = planet.api.text.find('removeDialog.confirm');
  return {
    words,
    label: `${words}: ${wordsOf(planet, moment)}`,
    look: 'is-small is-quiet',
    icon: 'trash',
    act: () => {
      ask({ kind: 'remove', target, moment });
    },
  };
}

function openActions(props: RowProps): Action[] {
  const { planet, target, moment, place } = props;
  const find = (key: string) => planet.api.text.find(`travel.${key}`);
  const words = wordsOf(planet, moment);
  const open: Action = {
    words: find('open'),
    look: 'is-small is-quiet',
    label: find('openLabel').replace('{message}', () => words),
    act: () => {
      planet.openMoment(target, moment);
    },
  };
  if (!place.isOpenHere) return [open];
  const hasChanges = planet.state.hasUnsavedChanges(planet.api.program.read());
  // With nothing changed since this moment, there is nothing to undo.
  if (place.isHere && !hasChanges) return [open];
  if (place.isHere) {
    const clear = {
      words: find('clear'),
      look: 'is-small',
      act: () => {
        props.ask({ kind: 'clear', target, here: moment });
      },
    };
    return [clear, open];
  }
  const goBack: Action = {
    words: find('goBack'),
    look: 'is-small is-soft',
    icon: 'undo',
    label: find('goBackLabel').replace('{message}', () => words),
    act: () => {
      if (hasChanges) props.ask({ kind: 'goBack', target, moment });
      else planet.goBack(target, moment);
    },
  };
  return [goBack, open];
}

// Only a moment still waiting here can be removed: Planet keeps every version it has.
function rowActions(props: RowProps): Action[] {
  const actions = openActions(props);
  return props.moment.kind === 'draft' ? [...actions, removeAction(props)] : actions;
}

// A draft always says it waits; the moment the project is at says so, else the newest says it is.
function Badges({ planet, moment, place }: Pick<RowProps, 'planet' | 'moment' | 'place'>) {
  const find = (key: string) => planet.api.text.find(`travel.${key}`);
  const isDraft = moment.kind === 'draft';
  return (
    <>
      {isDraft && <span className="planet-badge is-waiting">{find('waiting')}</span>}
      {place.isHere && <span className="planet-badge is-here">{find('here')}</span>}
      {!place.isHere && !isDraft && place.isNewest && (
        <span className="planet-badge">{find('newest')}</span>
      )}
    </>
  );
}

type LookProps = { api: PluginApi; look: MomentLook | null | undefined; alt: string };

// The stage at that moment, or its first blocks at a size to read. The row's words name it, so the blocks need none.
function MomentPicture({ api, look, alt }: LookProps): ReactNode {
  if (look?.stage === null && look.project.stacks.length > 0)
    return (
      <span className="planet-picture is-blocks" aria-hidden="true">
        <BlocksImage api={api} project={look.project} />
      </span>
    );
  return (
    <ProjectPicture src={look === null ? null : look?.stage} alt={alt}>
      <NoBlocks />
    </ProjectPicture>
  );
}

/** One moment on Time travel's path: a small picture, what changed and when, and Go back or Open. */
export function MomentRow(props: RowProps): ReactNode {
  const { planet, target, moment, place } = props;
  const words = wordsOf(planet, moment);
  const { place: picturePlace, isSeen } = useSeen();
  const look = useMomentLook(planet.parts, target, moment, isSeen);
  const find = (key: string) => planet.api.text.find(`travel.${key}`);
  const when = sayWhen(planet.api, createdOf(moment));
  return (
    <li className={place.isHere ? 'planet-moment is-here' : 'planet-moment'}>
      <span ref={picturePlace} className="planet-moment-picture">
        <MomentPicture
          api={planet.api}
          look={look}
          alt={find('pictureAlt').replace('{message}', () => words)}
        />
      </span>
      <div className="planet-moment-words">
        <div className="planet-moment-head">
          <strong>{words}</strong>
          <Badges planet={planet} moment={moment} place={place} />
        </div>
        <span className="planet-quiet planet-moment-facts">
          <span>{when}</span>
          {look && (
            <span>
              {find('blocks').replace('{count}', String(Object.keys(look.project.blocks).length))}
            </span>
          )}
        </span>
        <ActionButtons
          className="planet-moment-actions"
          label={words}
          actions={rowActions(props)}
          isBusy={planet.isBusy}
        />
      </div>
    </li>
  );
}
