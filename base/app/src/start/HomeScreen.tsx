import './home.css';
import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { Kernel } from '@rbs/kernel';
import { IconButton, useFocusReturn } from '@rbs/plugin-api';
import type { Position, Project } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import type { ProjectSource } from '../project-source';
import type { ProjectStorage } from '../storage/index';
import { ExamplesList } from '../window/ExamplesList';
import type { ExampleProject } from '../window/ExamplesList';
import { WindowDialog } from '../window/WindowDialog';
import { StartBrand } from './StartBrand';
import { ContinueCard } from './ContinueCard';
import { HomeTile, PluginTiles } from './HomeTiles';
import { ProjectCards } from './ProjectCards';

/** What Home needs: the project and storage, the examples, the plugins' `home` pieces, and a way to close. */
type HomeScreenProps = {
  project: ProjectSource;
  projectStorage: ProjectStorage;
  findText: FindText;
  announcer: Pick<Announcer, 'announce'>;
  examples: readonly ExampleProject[];
  mergeSpot: () => Position;
  blocksPicture: (project?: Project) => string;
  kernel: Pick<Kernel, 'registry' | 'apiFor' | 'plugins'>;
  close: () => void;
};

// Examples opens over Home; opening one closes both, so the example is in view.
function ExamplesOverHome(props: HomeScreenProps & { closeExamples: () => void }): ReactNode {
  const { findText } = props;
  return (
    <WindowDialog
      title={findText('window.examples.title')}
      closeLabel={findText('window.examples.close')}
      close={props.closeExamples}
    >
      <ExamplesList
        examples={props.examples}
        storage={props.projectStorage}
        findText={findText}
        announcer={props.announcer}
        onOpened={props.close}
        mergeSpot={props.mergeSpot}
      />
    </WindowDialog>
  );
}

// New project and Examples, then the plugins' tiles.
function Tiles(props: HomeScreenProps & { openExamples: () => void }): ReactNode {
  const { findText, close } = props;
  return (
    <div className="rbs-home-tiles">
      <HomeTile
        icon="newFile"
        title={findText('window.start.newProject')}
        about={findText('window.start.newProjectAbout')}
        isMain
        press={() => {
          void props.projectStorage.newProject();
          close();
        }}
      />
      <HomeTile
        icon="examples"
        title={findText('window.start.examples')}
        about={findText('window.start.examplesAbout')}
        press={props.openExamples}
      />
      <PluginTiles
        registry={props.kernel.registry}
        parts={{ kernel: props.kernel, findText }}
        leave={close}
      />
    </div>
  );
}

// Home takes focus on its first button: Continue, or New project when there is nothing to continue.
// It gives focus back when it closes.
function useHomeFocus() {
  const page = useRef<HTMLDivElement>(null);
  useFocusReturn();
  useEffect(() => {
    page.current?.querySelector<HTMLElement>('button')?.focus();
  }, []);
  return page;
}

// The page's parts, top to bottom: the title, Continue, the tiles and My projects.
function HomePage(
  props: HomeScreenProps & { titleId: string; openExamples: () => void },
): ReactNode {
  const { findText, close } = props;
  const page = useHomeFocus();
  return (
    <div ref={page} className="rbs-home-page">
      <h1 id={props.titleId}>{findText('window.start.homeTitle')}</h1>
      <ContinueCard {...props} continueProject={close} />
      <Tiles {...props} />
      <h2>{findText('window.start.myProjects')}</h2>
      <ProjectCards
        storage={props.projectStorage}
        findText={findText}
        announcer={props.announcer}
        plugins={props.kernel.plugins.map(({ info }) => info)}
        blocksPicture={props.blocksPicture}
        onOpened={close}
      />
    </div>
  );
}

/** Home: the last project to continue, New project, Examples, the plugins' tiles and My projects.
    It covers the window until one is chosen; Escape or Close goes back to the blocks. */
export function HomeScreen(props: HomeScreenProps): ReactNode {
  const { findText, close } = props;
  const titleId = useId();
  const [isExamplesOpen, setIsExamplesOpen] = useState(false);
  function closeOnEscape(event: KeyboardEvent): void {
    // A dialog over Home closes on its own Escape, and marks the key as used.
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    event.preventDefault();
    close();
  }
  return (
    <div
      className="rbs-home"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onKeyDown={closeOnEscape}
    >
      <div className="rbs-home-top">
        <StartBrand findText={findText} />
        <IconButton icon="close" label={findText('window.start.closeHome')} onClick={close} />
      </div>
      <HomePage
        {...props}
        titleId={titleId}
        openExamples={() => {
          setIsExamplesOpen(true);
        }}
      />
      {isExamplesOpen && (
        <ExamplesOverHome
          {...props}
          closeExamples={() => {
            setIsExamplesOpen(false);
          }}
        />
      )}
    </div>
  );
}
