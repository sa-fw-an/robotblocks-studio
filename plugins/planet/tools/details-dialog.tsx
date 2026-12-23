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
import { usePromised } from './use-picture';
import { callSignedIn } from './use-sending';

type DetailsProps = {
  planet: Planet;
  target: MyProject;
  save: (details: Details) => void;
  cancel: () => void;
  // The session ended: asks to sign in, then opens this again.
  signIn: () => void;
};

// Asked of Planet each time, since another device may have changed them.
async function fetchDetails(planet: Planet, repoName: string): Promise<Answer<Details>> {
  const answer = await callSignedIn(planet, (token) => listOwnProjects(planet.server, token));
  if (!answer.isOk) return answer;
  const own = answer.value.find((each) => each.repoName === repoName);
  return own === undefined ? { isOk: false, problem: NOT_FOUND } : { isOk: true, value: own };
}

function DetailsForm({
  planet,
  start,
  save,
  cancel,
}: Omit<DetailsProps, 'target' | 'signIn'> & { start: Details }) {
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
      </div>
    </DialogBox>
  );
}

/** Edit details: the title, description and tags of a project of mine, as they are on Planet now. */
export function DetailsDialog(props: DetailsProps): ReactNode {
  const { planet, target, save, cancel, signIn } = props;
  // The form takes the place of the first box, so the button that opened it is kept here.
  useFocusReturn();
  const details = usePromised(async () => {
    const answer = await fetchDetails(planet, target.repoName);
    if (!answer.isOk && answer.problem === SIGN_IN) signIn();
    return answer;
  }, target.repoName);
  const find = (key: string) => planet.api.text.find(key);
  if (details?.isOk === true) {
    return <DetailsForm planet={planet} start={details.value} save={save} cancel={cancel} />;
  }
  const words = details === undefined ? 'done.working' : (details?.problem ?? 'problems.other');
  return (
    <DialogBox
      role="dialog"
      title={find('detailsDialog.title')}
      confirm={{ words: find('detailsDialog.cancel'), press: cancel }}
    >
      <p role="status">{find(words)}</p>
    </DialogBox>
  );
}
