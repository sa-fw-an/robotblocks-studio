import type { PluginApi } from './api';
import type { HeadlessRender } from './headless-render';
import type { Project } from './project';

/** What an exporter's run gets besides the project: its plugin's `api`, and the headless render (05 §11, 07 §13.2). */
export type ExportCtx = {
  api: PluginApi;
  /** Renders the project being exported with no screen, using the seed of the last run. `maxTime` defaults to 60 s (07 §13.2). */
  render(options?: { maxTime?: number }): Promise<HeadlessRender>;
  /** An SVG picture of the project's blocks as the editor draws them, in the theme's colours (11 §6.2). */
  blocksPicture(): string;
  /** The app's play-only page as one standalone HTML file, with the project and its added files inside as data (05 §11.4). */
  playerPage(): Promise<string>;
};

/** A file type a plugin can save the project as, listed in Settings › Project › Export (05 §2, 09 §7). */
export type ExporterDefinition = {
  name: string;
  // A full text key, like `export-midi.label`.
  label: string;
  // Without the dot, like `mid`. The file is named after the project title.
  extension: string;
  mimeType: string;
  /** Makes the file. Text is saved as UTF-8. */
  run(project: Project, ctx: ExportCtx): Promise<Blob | Uint8Array | string>;
};
