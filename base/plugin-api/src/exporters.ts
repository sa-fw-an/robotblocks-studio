import type { PluginApi } from './api';
import type { HeadlessRender } from './headless-render';
import type { Project } from './project';

/** What an exporter's run gets besides the project: its plugin's `api`, and the headless render. */
export type ExportCtx = {
  api: PluginApi;
  /** Renders the project being exported with no screen, using the seed of the last run. `maxTime` defaults to 60 s. */
  render(options?: { maxTime?: number }): Promise<HeadlessRender>;
  /** An SVG picture of the project's blocks as the editor draws them, in the theme's colours. */
  blocksPicture(): string;
  /** The app's play-only page as one standalone HTML file, with the project and its added files inside as data. */
  playerPage(): Promise<string>;
  /** Says how much of a long export is done, from 0 to 1. The first call shows a bar with Cancel, so an exporter that calls it must heed `signal`. */
  showProgress(share: number): void;
  /** Aborted when the user presses Cancel. The exporter then stops and gives back `undefined`. */
  signal: AbortSignal;
};

/** A file type a plugin can save the project as, listed under Export… in the project menu. */
export type ExporterDefinition = {
  name: string;
  // A full text key, like `export-midi.label`.
  label: string;
  // Without the dot, like `mid`.
  extension: string;
  mimeType: string;
  /** The file's name without its extension. Without it the file is named after the project title. */
  fileName?(project: Project, ctx: ExportCtx): string;
  /** Makes the file. Text is saved as UTF-8. Gives back `undefined` when there is nothing to save, after a notification says why. */
  run(project: Project, ctx: ExportCtx): Promise<Blob | Uint8Array | string | undefined>;
};
