import type { Kernel } from '@rbs/kernel';
import type { ExportCtx, Project } from '@rbs/plugin-api';
import { pluginOfName } from '../full-name';
import { fileNameFor } from '../storage/project-files';

// A program with `forever` is cut here unless the exporter asks for another length (07 §13.2).
const EXPORT_SECONDS = 60;

/** What an export needs from the App: the plugins, the project, the last run's seed and a way to keep runs away. */
export type ExportParts = {
  kernel: Pick<Kernel, 'registry' | 'apiFor'>;
  readProject: () => Project;
  // The seed of the last run, so the export matches what was heard (07 §13.2).
  lastSeed: () => number | undefined;
  // Stops the run and starts none until `work` is done: the render uses the same plugins as live play (06 §16).
  whileExporting: <Result>(work: () => Promise<Result>) => Promise<Result>;
  // The editor that lays out the blocks is the join's, so it draws the picture (11 §6.2).
  blocksPicture: () => string;
  // The play-only page is built by the join, so the join puts the project in it (05 §11.4).
  playerPage: (project: Project) => Promise<string>;
};

/** A file ready to download. */
export type ExportedFile = { fileName: string; bytes: Uint8Array; type: string };

async function toBytes(made: Blob | Uint8Array | string): Promise<Uint8Array> {
  if (typeof made === 'string') return new TextEncoder().encode(made);
  if (made instanceof Uint8Array) return made;
  return new Uint8Array(await made.arrayBuffer());
}

/** Runs one exporter, by full name like `export-midi.midi`, on the open project, and gives back its file (05 §11, 07 §13.2). */
export async function exportProject(
  parts: ExportParts,
  exporter: string,
  untitled: string,
): Promise<ExportedFile> {
  const definition = parts.kernel.registry.exporters.get(exporter);
  if (definition === undefined) throw new Error(`There is no exporter called ${exporter}`);
  const api = parts.kernel.apiFor(pluginOfName(exporter));
  const project = parts.readProject();
  const ctx: ExportCtx = {
    api,
    render: (options) =>
      api.engine.renderHeadless(project, {
        seed: parts.lastSeed(),
        maxTime: options?.maxTime ?? EXPORT_SECONDS,
      }),
    blocksPicture: parts.blocksPicture,
    playerPage: () => parts.playerPage(project),
  };
  const bytes = await parts.whileExporting(async () => toBytes(await definition.run(project, ctx)));
  const fileName = fileNameFor(project.title, untitled, definition.extension);
  return { fileName, bytes, type: definition.mimeType };
}
