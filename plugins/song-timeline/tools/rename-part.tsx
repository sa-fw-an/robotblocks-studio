import { DialogBox } from '@rbs/plugin-api';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { LogicActionsService } from '../../logic/services';
import { wordsOf } from './box-words';
import type { Timeline } from './use-timeline';

type RenamePartProps = { timeline: Timeline; name: string; close: () => void };

// Gives the part its new name. False when another part has it.
function renamePart({ api, tell, chosen }: Timeline, name: string, newName: string): boolean {
  if (newName === name) return true;
  const actions = api.services.get<LogicActionsService>('logic.actions');
  const changes = actions.renameChanges(name, newName);
  if (changes === undefined) return false;
  const focus = chosen === undefined ? [] : [chosen];
  api.program.apply({ label: 'song-timeline.steps.rename', source: 'tool', changes, focus });
  tell({ words: wordsOf(api, 'done.renamed', { name, newName }) });
  return true;
}

/** Asks for a part's new name, and gives it to every block that names the part, in one edit step. */
export function RenamePart({ timeline, name, close }: RenamePartProps): ReactNode {
  const { api } = timeline;
  const [typed, setTyped] = useState(name);
  const [problem, setProblem] = useState<'empty' | 'taken'>();
  const confirm = () => {
    if (typed.trim() === '') setProblem('empty');
    else if (renamePart(timeline, name, typed.trim())) close();
    else setProblem('taken');
  };
  return (
    <DialogBox
      role="dialog"
      title={wordsOf(api, 'rename.title', { name })}
      confirm={{ words: api.text.find('rename.confirm'), press: confirm }}
      cancel={{ words: api.text.find('rename.cancel'), press: close }}
    >
      <label className="rbs-tool-field">
        {api.text.find('rename.name')}
        <input
          value={typed}
          onChange={(event) => {
            setTyped(event.target.value);
            setProblem(undefined);
          }}
        />
      </label>
      <p role="alert" className="song-timeline-refused">
        {problem === undefined ? '' : api.text.find(`rename.${problem}`)}
      </p>
    </DialogBox>
  );
}
