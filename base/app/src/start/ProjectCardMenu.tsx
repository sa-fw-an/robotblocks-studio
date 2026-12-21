import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox, downloadFile } from '@rbs/plugin-api';
import type { FindText } from '../find-text';
import type { ProjectStorage, ProjectSummary } from '../storage/index';
import { DeleteDialog } from '../storage/project-row';
import type { MenuItem } from '../menu';
import { MenuButton } from '../window/MenuButton';
import { fillWords } from '../window/language-files';

type Asking = 'nothing' | 'rename' | 'delete';

type ProjectCardMenuProps = {
  project: ProjectSummary;
  // The title the card shows, with the untitled words for a project with no title.
  title: string;
  storage: ProjectStorage;
  findText: FindText;
  // Runs an action, then lists the projects again and shows a problem, if any.
  attempt: (action: () => Promise<void>) => Promise<void>;
};

// Enter or Rename keeps the typed name; Cancel or Escape keeps the old one.
function RenameDialog(props: ProjectCardMenuProps & { close: () => void }): ReactNode {
  const { project, findText, storage } = props;
  const fieldId = useId();
  const [typed, setTyped] = useState(project.title);
  function rename(): void {
    props.close();
    void props.attempt(() => storage.renameProject(project.id, typed.trim()));
  }
  return (
    <DialogBox
      role="dialog"
      title={findText('storage.rename')}
      confirm={{ words: findText('storage.rename'), press: rename }}
      cancel={{ words: findText('storage.cancel'), press: props.close }}
    >
      <label htmlFor={fieldId}>{findText('storage.projectName')}</label>
      <input
        id={fieldId}
        value={typed}
        placeholder={findText('window.untitled')}
        onChange={(event) => {
          setTyped(event.target.value);
        }}
      />
    </DialogBox>
  );
}

function listItems(props: ProjectCardMenuProps, ask: (asking: Asking) => void): MenuItem[] {
  const { project, findText, storage, attempt } = props;
  const words = (key: string) => findText(`window.start.${key}`);
  const download = async () => {
    const file = await storage.storedProjectFile(project.id, findText('storage.untitled'));
    downloadFile(file.fileName, file.bytes, 'application/zip');
  };
  const copyTitle = fillWords(words('copyOf'), { title: props.title });
  return [
    {
      words: words('renameProject'),
      icon: 'pen',
      act: () => {
        ask('rename');
      },
    },
    {
      words: words('duplicateProject'),
      icon: 'duplicate',
      act: () => void attempt(() => storage.duplicateProject(project.id, copyTitle)),
    },
    { words: words('downloadProject'), icon: 'download', act: () => void attempt(download) },
    {
      words: words('deleteProject'),
      icon: 'trash',
      act: () => {
        ask('delete');
      },
    },
  ];
}

/** A project card's More (⋯) button: Rename…, Duplicate, Download and Delete… for that project, without opening it. */
export function ProjectCardMenu(props: ProjectCardMenuProps): ReactNode {
  const { project, findText, storage } = props;
  const [asking, setAsking] = useState<Asking>('nothing');
  const close = () => {
    setAsking('nothing');
  };
  return (
    <>
      <MenuButton
        icon="more"
        label={fillWords(findText('window.start.projectMore'), { title: props.title })}
        items={listItems(props, setAsking)}
      />
      {asking === 'rename' && <RenameDialog {...props} close={close} />}
      {asking === 'delete' && (
        <DeleteDialog
          title={props.title}
          findText={findText}
          onDone={(isDeleting) => {
            close();
            if (isDeleting) void props.attempt(() => storage.deleteProject(project.id));
          }}
        />
      )}
    </>
  );
}
