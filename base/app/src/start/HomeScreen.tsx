import './home.css';
import { useEffect, useId, useRef } from 'react';
import type { KeyboardEvent, ReactNode } from 'react';
import type { Kernel, Registry } from '@rbs/kernel';
import { IconButton, useFocusReturn } from '@rbs/plugin-api';
import type { Position, Project } from '@rbs/plugin-api';
import type { Announcer } from '../access/announcer';
import type { FindText } from '../find-text';
import { Notifications } from '../notifications/Notifications';
import type { NotificationStore } from '../notifications/notification-store';
import type { ProjectSource } from '../project-source';
import { startNewProject } from '../storage/index';
import type { ProjectStorage } from '../storage/index';
import { ExamplesList } from '../window/ExamplesList';
import type { ExampleProject } from '../window/example-groups';
import { WindowCover } from '../window/WindowCover';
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
  notifications: NotificationStore;
  examples: readonly ExampleProject[];
  mergeSpot: () => Position;
  blocksPicture: (project?: Project) => string;
  kernel: Pick<Kernel, 'registry' | 'apiFor' | 'plugins'>;
  // The plugins' tiles come from here, without the plugins that are hidden now.
  registry: Pick<Registry, 'pieces'>;
  close: () => void;
  // Examples shows over Home, at an address of its own.
  isExamplesOpen: boolean;
  openExamples: () => void;
  closeExamples: () => void;
};

// Examples opens over Home; opening one closes both, so the example is in view.
function ExamplesOverHome(props: HomeScreenProps): ReactNode {
  const { findText } = props;
  return (
    <WindowDialog
      className="rbs-examples"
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

// Home closes on the new project, so its address is the new project's. It stays when there is no room for one.
async function openNewProject({ projectStorage, close, ...parts }: HomeScreenProps): Promise<void> {
  if (await startNewProject({ ...parts, storage: projectStorage })) close();
}

// New project and Examples, then the plugins' tiles.
function Tiles(props: HomeScreenProps): ReactNode {
  const { findText, close } = props;
  return (
    <div className="rbs-home-tiles">
      <HomeTile
        icon="newFile"
        title={findText('window.start.newProject')}
        about={findText('window.start.newProjectAbout')}
        isMain
        press={() => {
          void openNewProject(props);
        }}
      />
      <HomeTile
        icon="examples"
        title={findText('window.start.examples')}
        about={findText('window.start.examplesAbout')}
        press={props.openExamples}
      />
      <PluginTiles
        registry={props.registry}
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
function HomePage(props: HomeScreenProps & { titleId: string }): ReactNode {
  const { findText, close } = props;
  const page = useHomeFocus();
  return (
    <div ref={page} className="rbs-home-page">
      <h1 id={props.titleId}>{findText('window.start.homeTitle')}</h1>
      <ContinueCard {...props} continueProject={close} />
      <Tiles {...props} />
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

// The page over the window, with its brand and Close in the top row.
function HomePanel(props: HomeScreenProps): ReactNode {
  const { findText, close } = props;
  const titleId = useId();
  function closeOnEscape(event: KeyboardEvent): void {
    // A dialog that a project's card opened closes on its own Escape, and marks the key as used.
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
      <div className="rbs-home-notifications">
        <Notifications store={props.notifications} findText={findText} />
      </div>
      <div className="rbs-home-top">
        <StartBrand findText={findText} />
        <IconButton icon="close" label={findText('window.start.closeHome')} onClick={close} />
      </div>
      <HomePage {...props} titleId={titleId} />
    </div>
  );
}

/** Home: the last project to continue, New project, Examples, the plugins' tiles and My projects.
    It covers the window until one is chosen; Escape or Close goes back to the blocks. */
export function HomeScreen(props: HomeScreenProps): ReactNode {
  return (
    <>
      <WindowCover close={props.close}>
        <HomePanel {...props} />
      </WindowCover>
      {/* After Home, not inside it, so Examples is always the cover on top, even when both open at once. */}
      {props.isExamplesOpen && <ExamplesOverHome {...props} />}
    </>
  );
}
