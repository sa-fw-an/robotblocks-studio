import { pluginIcon, pluginOfName } from '@rbs/plugin-api';
import type { IconName } from '@rbs/plugin-api';
import type { FileActions } from '../storage/index';
import { findFilePickers, startNewProject } from '../storage/index';
import type { ProjectActionsProps } from './project-actions';
import type { OpenDialog } from './ProjectDialogs';
import { buttonStateOf, useWatchedButtons } from './use-piece-buttons';
import type { WatchedButton } from './use-piece-buttons';

/** One item of the project menu. `words` and `help` are text keys: its name and the one line under it. */
export type MenuEntry = {
  name: string;
  words: string;
  help: string;
  icon: IconName;
  // Why it can't be pressed now, in the app's language; not given for an item that works.
  whyOff?: string;
  act: () => void;
};

/** What the base's own items need: the project actions' parts, the file actions and the dialogs they open. */
type BaseItemParts = {
  parts: ProjectActionsProps;
  files: FileActions;
  openDialog: (dialog: OpenDialog) => void;
};

// The base's own entries find their words under `window.projectMenu`.
function baseEntry(name: string, icon: IconName, act: () => void): MenuEntry {
  const key = `window.projectMenu.${name}`;
  return { name, words: key, help: `${key}Help`, icon, act };
}

// Without file pickers every save is a new download, so Download a copy would do just what Download a file does.
function listSaveEntries(files: FileActions): MenuEntry[] {
  const save = baseEntry('save', 'download', () => {
    files.save('save');
  });
  if (findFilePickers() === undefined) return [save];
  const saveCopy = baseEntry('saveCopy', 'saveCopy', () => {
    files.save('saveAs');
  });
  return [save, saveCopy];
}

/** The base's own items: Download a file, Download a copy, Open…, New and Examples…. */
export function listBaseEntries({ parts, files, openDialog }: BaseItemParts): MenuEntry[] {
  return [
    ...listSaveEntries(files),
    baseEntry('open', 'open', () => {
      openDialog('myProjects');
    }),
    baseEntry('newProject', 'newFile', () => void startNewProject(parts)),
    baseEntry('examples', 'examples', () => {
      openDialog('examples');
    }),
  ];
}

/** The plugins' own items, like "Save points…", leaving out the ones whose plugin hides them now. */
export function usePluginEntries(parts: ProjectActionsProps): MenuEntry[] {
  const { kernel } = parts.exportParts;
  const items = [...kernel.registry.projectMenuItems];
  const watched: WatchedButton[] = items.map(([fullName, item]) => ({
    fullName,
    watch: item.watchItem,
  }));
  const states = useWatchedButtons(watched, kernel);
  return items.flatMap(([fullName, item]) => {
    const state = buttonStateOf(states, fullName);
    if (state.kind === 'hidden') return [];
    return [
      {
        name: fullName,
        words: item.label,
        help: item.help,
        icon: pluginIcon(item.icon),
        whyOff: state.kind === 'greyed' ? state.why : undefined,
        act: () => {
          item.act(kernel.apiFor(pluginOfName(fullName)));
        },
      },
    ];
  });
}
