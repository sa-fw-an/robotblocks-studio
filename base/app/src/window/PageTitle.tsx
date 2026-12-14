import { useEffect } from 'react';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import { fillWords } from './language-files';
import { useProject } from './use-project';

type PageTitleProps = { project: ProjectSource; findText: FindText };

/** Names the browser tab after the project, so tabs and the window list can be told apart. Draws nothing. */
export function PageTitle({ project, findText }: PageTitleProps): null {
  const { title } = useProject(project);
  const shownTitle = title === '' ? findText('window.untitled') : title;
  const pageTitle = fillWords(findText('window.pageTitle'), { title: shownTitle });
  useEffect(() => {
    document.title = pageTitle;
  }, [pageTitle]);
  return null;
}
