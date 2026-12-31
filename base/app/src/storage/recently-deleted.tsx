import { useId, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { shownTitle } from '../shown-title';
import { sayWhenDeleted } from '../start/saved-when';
import { fillWords } from '../window/language-files';
import { DAYS_KEPT } from './deleted-projects';
import type { DeletedProject } from './deleted-projects';
import { ActionButton } from './project-row';
import type { ProjectStorage } from './project-storage';

type ForeverDialogProps = {
  title: string;
  findText: FindText;
  close: () => void;
  deleteForever: () => void;
};

function ForeverDialog({ title, findText, close, deleteForever }: ForeverDialogProps): ReactNode {
  return (
    <DialogBox
      role="alertdialog"
      title={title}
      isDestructive
      confirm={{
        words: findText('storage.recentlyDeleted.deleteForever'),
        press: () => {
          close();
          deleteForever();
        },
      }}
      cancel={{ words: findText('storage.cancel'), press: close }}
    >
      <p>{findText('storage.recentlyDeleted.deleteForeverQuestion')}</p>
    </DialogBox>
  );
}

type RowProps = {
  deleted: DeletedProject;
  title: string;
  findText: FindText;
  restore: () => void;
  deleteForever: () => void;
};

function DeletedRow(props: RowProps): ReactNode {
  const { deleted, title, findText } = props;
  const [isAsking, setIsAsking] = useState(false);
  const titleId = useId();
  return (
    <li className="rbs-project-row">
      <span className="rbs-project-words">
        <span id={titleId} className="rbs-project-title" dir="auto">
          {title}
        </span>{' '}
        <time dateTime={deleted.deletedAt}>{sayWhenDeleted(deleted.deletedAt, findText)}</time>
      </span>
      <span className="rbs-project-buttons">
        <ActionButton
          label={findText('storage.recentlyDeleted.restore')}
          titleId={titleId}
          onClick={props.restore}
        />
        <ActionButton
          label={findText('storage.recentlyDeleted.deleteForever')}
          titleId={titleId}
          onClick={() => {
            setIsAsking(true);
          }}
        />
      </span>
      {isAsking && (
        <ForeverDialog
          title={title}
          findText={findText}
          deleteForever={props.deleteForever}
          close={() => {
            setIsAsking(false);
          }}
        />
      )}
    </li>
  );
}

type RecentlyDeletedProps = {
  deleted: readonly DeletedProject[];
  storage: Pick<ProjectStorage, 'restoreProject' | 'deleteProjectForever'>;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  // Runs an action, then lists the projects again.
  attempt: (action: () => Promise<void>) => Promise<void>;
};

function DeletedList(props: RecentlyDeletedProps & { focusHeading: () => void }): ReactNode {
  const { deleted, storage, findText, announcer, attempt, focusHeading } = props;
  // The pressed row goes, so the focus moves to the heading.
  async function act(action: () => Promise<void>): Promise<void> {
    await attempt(action);
    focusHeading();
  }
  async function restore(id: string, title: string): Promise<void> {
    await storage.restoreProject(id);
    announcer.announce(fillWords(findText('storage.recentlyDeleted.restored'), { title }));
  }
  return (
    <ul className="rbs-project-list">
      {deleted.map((each) => {
        const { id } = each.project;
        const title = shownTitle(each.project.title, findText);
        return (
          <DeletedRow
            key={id}
            deleted={each}
            title={title}
            findText={findText}
            restore={() => void act(() => restore(id, title))}
            deleteForever={() => void act(() => storage.deleteProjectForever(id))}
          />
        );
      })}
    </ul>
  );
}

/** The deleted projects that can still be restored, folded away under My Projects. With none there is nothing to show. */
export function RecentlyDeleted(props: RecentlyDeletedProps): ReactNode {
  const { deleted, findText } = props;
  const [isOpen, setIsOpen] = useState(false);
  const heading = useRef<HTMLElement>(null);
  // Open, it stays after its last project goes, so the focus has somewhere to be.
  if (deleted.length === 0 && !isOpen) return null;
  return (
    <details
      className="rbs-recently-deleted"
      onToggle={(event) => {
        setIsOpen(event.currentTarget.open);
      }}
    >
      <summary ref={heading}>{findText('storage.recentlyDeleted.title')}</summary>
      <p>{fillWords(findText('storage.recentlyDeleted.help'), { days: DAYS_KEPT })}</p>
      {deleted.length === 0 ? (
        <p>{findText('storage.recentlyDeleted.none')}</p>
      ) : (
        <DeletedList {...props} focusHeading={() => heading.current?.focus()} />
      )}
    </details>
  );
}
