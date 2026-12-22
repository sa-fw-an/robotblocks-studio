import type { FindText } from '../find-text';
import { OpenChoiceQuestion, useOpenChoice } from './open-choice';
import type { ProjectStorage } from './project-storage';
import { SameProjectDialog, useSameProjectChoice } from './same-project-question';

/** The questions opening projects may ask: "Replace or merge?", and "Replace it or keep both?" when a backup's
    project is already stored. Draw `dialogs` somewhere in the screen that opens projects. */
export function useOpening(storage: ProjectStorage, findText: FindText) {
  const { question, askHowToOpen } = useOpenChoice(storage);
  const { pendingChoice, choose } = useSameProjectChoice();
  const dialogs = (
    <>
      {question !== undefined && <OpenChoiceQuestion question={question} findText={findText} />}
      {pendingChoice !== undefined && (
        <SameProjectDialog choice={pendingChoice} findText={findText} />
      )}
    </>
  );
  return { askHowToOpen, choose, dialogs };
}
