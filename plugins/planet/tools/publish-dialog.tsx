import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox } from '@rbs/plugin-api';
import type { PluginApi } from '@rbs/plugin-api';
import type { PublishForm } from '../planet-actions';
import { makeThumbnail } from '../thumbnail';
import { TextBox } from './text-box';

// Matches what the server takes, so the box stops the person before the server would.
const MOST_TITLE_CHARS = 80;
const MOST_DESCRIPTION_CHARS = 1000;
// Five short tags and the spaces between them.
const MOST_TAGS_CHARS = 130;

type PublishDialogProps = {
  api: PluginApi;
  // The title to start with: the project's own, or the shared project's when updating it.
  startTitle: string;
  isUpdate: boolean;
  // The shared project this one is a remix of, when it is one.
  remixTitle: string | null;
  publish: (form: PublishForm) => void;
  cancel: () => void;
};

type Picture = { kind: 'making' } | { kind: 'made'; thumbnail: string | null };

// The picture is made once as the dialog opens. A project that fails to run still publishes, with no picture.
function usePicture(api: PluginApi): Picture {
  const [picture, setPicture] = useState<Picture>({ kind: 'making' });
  useEffect(() => {
    let isShown = true;
    const show = (thumbnail: string | null) => {
      if (isShown) setPicture({ kind: 'made', thumbnail });
    };
    makeThumbnail(api).then(show, () => {
      show(null);
    });
    return () => {
      isShown = false;
    };
  }, [api]);
  return picture;
}

function PicturePreview({ api, picture }: { api: PluginApi; picture: Picture }): ReactNode {
  if (picture.kind === 'making') return <p>{api.text.find('publishDialog.makingPicture')}</p>;
  if (picture.thumbnail === null) return <p>{api.text.find('publishDialog.noPicture')}</p>;
  return (
    <figure className="planet-preview">
      <img src={picture.thumbnail} alt={api.text.find('publishDialog.pictureAlt')} />
      <figcaption>{api.text.find('publishDialog.picture')}</figcaption>
    </figure>
  );
}

type FieldProps = { label: string; value: string; change: (value: string) => void };

function TextArea({ label, value, change }: FieldProps) {
  const id = useId();
  return (
    <>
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
    </>
  );
}

/** Publish or update a project on Planet: its title, description and tags, with a picture of the stage. */
export function PublishDialog(props: PublishDialogProps): ReactNode {
  const { api } = props;
  const [title, setTitle] = useState(props.startTitle);
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const picture = usePicture(api);
  const isReady = picture.kind === 'made' && title.trim() !== '';
  const find = (key: string) => api.text.find(`publishDialog.${key}`);
  return (
    <DialogBox
      role="dialog"
      title={find(props.isUpdate ? 'updateTitle' : 'title')}
      confirm={{
        words: find(props.isUpdate ? 'update' : 'publish'),
        press: () => {
          if (!isReady) return;
          props.publish({ title, description, tags, thumbnail: picture.thumbnail });
        },
      }}
      cancel={{ words: find('cancel'), press: props.cancel }}
    >
      <div className="planet-form">
        <TextBox
          label={find('name')}
          value={title}
          change={setTitle}
          mostChars={MOST_TITLE_CHARS}
        />
        <TextArea label={find('description')} value={description} change={setDescription} />
        <TextBox label={find('tags')} value={tags} change={setTags} mostChars={MOST_TAGS_CHARS} />
        {props.remixTitle !== null && <p>{find('remixOf').replace('{title}', props.remixTitle)}</p>}
        <PicturePreview api={api} picture={picture} />
        <p>{find('keyNote')}</p>
      </div>
    </DialogBox>
  );
}
