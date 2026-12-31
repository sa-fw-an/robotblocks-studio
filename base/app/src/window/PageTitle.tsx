import { useEffect } from 'react';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { shownTitle } from '../shown-title';
import { fillWords } from './language-files';
import { useProject } from './use-project';

type PageTitleProps = { project: ProjectSource; findText: FindText };

/** Names the browser tab after the project, so tabs and the window list can be told apart. Draws nothing. */
export function PageTitle({ project, findText }: PageTitleProps): null {
  const { title } = useProject(project);
  const pageTitle = fillWords(findText('window.pageTitle'), {
    title: shownTitle(title, findText),
  });
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);
  return null;
}
