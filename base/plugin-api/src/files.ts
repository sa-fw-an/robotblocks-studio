import type { Project } from './project';

/** A file to open, as the user chose or dropped it: its name and its bytes. */
export type OpenedFile = { name: string; bytes: Uint8Array };

/** What a file opener made of a file: project file text to open like any project, 'handled' when the plugin showed it itself, or a problem. */
export type OpenerResult =
  | {
      kind: 'project';
      text: string;
      title?: string;
      /** Plain sentences in the plugin's own words for the open report. They stand in for its "needs the … plugin" lines. */
      reportLines?: string[];
    }
  | { kind: 'handled' }
  | { kind: 'problem'; key: string };

/** A way to open a file that isn't a RobotBlocks project, like a MIDI file, from Open a file… or a drop. */
export type FileOpener = {
  /** File endings this opener reads, lower case with the dot, like '.mid'. */
  extensions: readonly string[];
  /** Reads the file: gives back project file text to open like any project, 'handled' when the plugin showed it itself, or a problem (one of the plugin's own text keys). */
  open(file: OpenedFile): Promise<OpenerResult>;
};

/** A save file read without opening it: the checked project, or why it can't be read, like 'damaged' or 'newerFormat'. */
export type ReadFileResult = { project: Project } | { problem: string };

/** Runs just before Replace puts another project into the open one, so a plugin can keep a copy of the open one first.
    `title` is the title of the project about to come in. The app waits for it before replacing. Reject when no copy
    could be kept: the app then puts the old project in Recently deleted. */
export type ReplaceKeeper = (opening: { title: string }) => Promise<void>;

/** Opening other kinds of files through the app's one Open a file…, and the open project's own save file. */
export type FilesApi = {
  /** Adds a file opener. Gives back a function that removes it; it is removed anyway when the plugin stops. */
  addOpener(opener: FileOpener): () => void;
  /** Adds a keeper that runs before Replace overwrites the open project. Gives back a function that removes it;
      it is removed anyway when the plugin stops. */
  beforeReplace(keep: ReplaceKeeper): () => void;
  /** The open project's save file, with its added files: the same bytes Download a file writes. */
  saveFile(): Promise<Uint8Array>;
  /** Reads save file bytes through the same upgrades and repairs as opening, without opening them. Their added files are kept in this browser, so the project's `assets` can go in with `addAsset` changes. */
  readFile(bytes: Uint8Array): Promise<ReadFileResult>;
  /** Opens save file bytes the way Open a file… does: it asks "Replace or merge?" and shows what the open check found. `title` names the file in that question. Gives back true once it replaced or merged; false after Cancel, or when the file couldn't open (the app says why). */
  openProject(file: { bytes: Uint8Array; title: string }): Promise<boolean>;
  /** Opens project.json text as a project of its own in My Projects, with a new id and no question. The project open before stays there. Store the files it names with `api.assets.store` first. */
  openAsNew(projectText: string): Promise<void>;
  /** Puts project.json text in place of the open project, the way Replace does, with no question: ask first. The old project is kept, by a `beforeReplace` keeper or in Recently deleted. Rejects, changing nothing, when there is no room to keep it. */
  replaceOpen(projectText: string): Promise<void>;
  /** Draws a project's blocks as the editor shows them, as SVG text in the theme's colours now. The project need not be the open one, like one from `readFile`. Show it as an image, never as HTML in the page. */
  blocksPicture(project: Project): string;
};
