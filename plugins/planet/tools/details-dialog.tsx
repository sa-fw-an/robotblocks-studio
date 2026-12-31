import { useState } from 'react';
import type { ReactNode } from 'react';
import { DialogBox, useFocusReturn } from '@rbs/plugin-api';
import { listOwnProjects } from '../account-calls';
import type { MyProject } from '../planet-memory';
import { NOT_FOUND, SIGN_IN } from '../planet-request';
import type { Answer } from '../planet-request';
import type { Details } from '../project-calls';
import { DescriptionBox, MOST_TITLE_CHARS } from './project-dialog';
import { TagPicker } from './tag-picker';
import { TextBox } from './text-box';
import type { Planet } from './use-planet';
import { usePromised } from './use-promised';
import { callSignedIn } from './use-sending';

type CurrentProps = {
  planet: Planet;
  target: MyProject;
  title: string;
  cancel: () => void;
  // The session ended: asks to sign in, then opens this again.
  signIn: () => void;
  children: (details: Details) => ReactNode;
};

// Asked of Planet each time, since another device may have changed them.
async function fetchDetails(planet: Planet, repoName: string): Promise<Answer<Details>> {
  const answer = await callSignedIn(planet, (token) => listOwnProjects(planet.server, token));
  if (!answer.isOk) return answer;
  const own = answer.value.find((each) => each.repoName === repoName);
  return own === undefined ? { isOk: false, problem: NOT_FOUND } : { isOk: true, value: own };
}

/** Shows a form that starts with a project's title, description and tags as they are on Planet now. */
export function CurrentDetails(props: CurrentProps): ReactNode {
  const { planet, target, title, cancel, signIn, children } = props;
  // The form takes the place of the first box, so the button that opened it is kept here.
  useFocusReturn();
  const details = usePromised(async () => {
    const answer = await fetchDetails(planet, target.repoName);
    if (!answer.isOk && answer.problem === SIGN_IN) signIn();
    return answer;
  }, target.repoName);
  if (details?.isOk === true) return children(details.value);
  const words = details === undefined ? 'done.working' : (details?.problem ?? 'problems.other');
  return (
    <DialogBox
      role="dialog"
      title={title}
      confirm={{ words: planet.api.text.find('detailsDialog.cancel'), press: cancel }}
    >
      <p role="status">{planet.api.text.find(words)}</p>
    </DialogBox>
  );
}

type FormProps = {
  planet: Planet;
  start: Details;
  status: ReactNode;
  save: (details: Details) => void;
  cancel: () => void;
};

/** Edit details: the title, description and tags of a project of mine. */
export function DetailsForm({ planet, start, status, save, cancel }: FormProps): ReactNode {
  const [title, setTitle] = useState(start.title);
  const [description, setDescription] = useState(start.description);
  const [tags, setTags] = useState(start.tags);
  const find = (key: string) => planet.api.text.find(key);
  return (
    <DialogBox
      role="dialog"
      title={find('detailsDialog.title')}
      confirm={{
        words: find('detailsDialog.confirm'),
        press: () => {
          if (title.trim() !== '') save({ title, description, tags });
        },
      }}
      cancel={{ words: find('detailsDialog.cancel'), press: cancel }}
    >
      <div className="planet-form">
        <TextBox
          label={find('shareDialog.name')}
          value={title}
          change={setTitle}
          mostChars={MOST_TITLE_CHARS}
        />
        <DescriptionBox
          label={find('shareDialog.description')}
          value={description}
          change={setDescription}
        />
        <TagPicker planet={planet} chosen={tags} choose={setTags} />
        {status}
      </div>
    </DialogBox>
  );
}
