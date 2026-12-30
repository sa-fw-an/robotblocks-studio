import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi, Project } from '@rbs/plugin-api';
import type { Details } from '../project-calls';
import type { ProjectForm } from './project-tasks';
import { PicturePreview, usePicture } from './stage-picture';
import { TagPicker } from './tag-picker';
import { TextBox } from './text-box';
import type { Planet } from './use-planet';

// Matches what GitHub takes for a repo's description, so the box stops the person before the server would.
/** The most letters a project's title may have. */
export const MOST_TITLE_CHARS = 80;
const MOST_DESCRIPTION_CHARS = 350;

type ProjectDialogProps = {
  planet: Planet;
  // Track my project asks for a name and words; Share on Planet adds tags.
  kind: 'track' | 'share';
  start: Details;
  // Reads the project the picture shows: the one that others get.
  readProject: () => Promise<Project | null>;
  // One more line under the first, like what others don't get yet.
  note?: string;
  status: ReactNode;
  send: (form: ProjectForm) => void;
  cancel: () => void;
};

type FieldProps = { label: string; value: string; change: (value: string) => void };

/** The box for a project's description. */
export function DescriptionBox({ label, value, change }: FieldProps): ReactNode {
  const id = useId();
  return (
    <div className="planet-field">
      <label htmlFor={id}>{label}</label>
      <textarea
        id={id}
        value={value}
        rows={3}
        maxLength={MOST_DESCRIPTION_CHARS}
        onChange={(event) => {
          change(event.target.value);
        }}
      />
    </div>
  );
}

function KeyNote({ api, kind }: { api: PluginApi; kind: ProjectDialogProps['kind'] }) {
  if (kind !== 'track') return null;
  return <p className="planet-note">{api.text.find('trackDialog.keyNote')}</p>;
}

/** Track my project, or Share on Planet: a project's name and words, its tags when shared, and a picture of the stage. */
export function ProjectDialog(props: ProjectDialogProps): ReactNode {
  const { planet, kind } = props;
  const { api } = planet;
  const [title, setTitle] = useState(props.start.title);
  const [description, setDescription] = useState(props.start.description);
  const [tags, setTags] = useState(props.start.tags);
  const picture = usePicture(api, props.readProject);
  const isReady = picture.kind === 'made' && title.trim() !== '';
  const find = (key: string) => api.text.find(`${kind}Dialog.${key}`);
  return (
    <DialogBox
      role="dialog"
      title={find('title')}
      confirm={{
        words: find('confirm'),
        press: () => {
          if (isReady) props.send({ title, description, tags, thumbnail: picture.thumbnail });
        },
      }}
      cancel={{ words: find('cancel'), press: props.cancel }}
    >
      <div className="planet-form">
        <p className="planet-quiet">{find('intro')}</p>
        {props.note !== undefined && <p className="planet-note">{props.note}</p>}
        <TextBox
          label={find('name')}
          value={title}
          change={setTitle}
          mostChars={MOST_TITLE_CHARS}
        />
        <DescriptionBox label={find('description')} value={description} change={setDescription} />
        {kind === 'share' && <TagPicker planet={planet} chosen={tags} choose={setTags} />}
        <PicturePreview api={api} picture={picture} />
        <KeyNote api={api} kind={kind} />
        {props.status}
      </div>
    </DialogBox>
  );
}
