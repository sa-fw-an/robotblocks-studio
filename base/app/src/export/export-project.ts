import type { Kernel } from '@rbs/kernel';
import { pluginOfName } from '@rbs/plugin-api';
import type { ExportCtx, Project } from '@rbs/plugin-api';
import { fileNameFor } from '../storage/project-files';

// A program with `forever` is cut here unless the exporter asks for another length.
const EXPORT_SECONDS = 60;

/** What an export needs from the App: the plugins, the project, the last run's seed and a way to keep runs away. */
export type ExportParts = {
  kernel: Pick<Kernel, 'registry' | 'apiFor'>;
  readProject: () => Project;
  // The seed of the last run, so the export matches what was heard.
  lastSeed: () => number | undefined;
  // Stops the run and starts none until `work` is done: the render uses the same plugins as live play.
  whileExporting: <Result>(work: () => Promise<Result>) => Promise<Result>;
  // The editor that lays out the blocks is the join's, so it draws the picture.
  blocksPicture: () => string;
  // The play-only page is built by the join, so the join puts the project in it.
  playerPage: (project: Project) => Promise<string>;
};

/** A file ready to download. */
export type ExportedFile = { fileName: string; bytes: Uint8Array; type: string };

async function toBytes(made: Blob | Uint8Array | string): Promise<Uint8Array> {
  if (typeof made === 'string') return new TextEncoder().encode(made);
  if (made instanceof Uint8Array) return made;
  return new Uint8Array(await made.arrayBuffer());
}

/** Runs one exporter, by full name like `export-midi.midi`, on the open project, and gives back its file,
 * or `undefined` when the exporter found nothing to save and has said so. */
export async function exportProject(
  parts: ExportParts,
  exporter: string,
  untitled: string,
): Promise<ExportedFile | undefined> {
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
  const made = await parts.whileExporting(() => definition.run(project, ctx));
  if (made === undefined) return undefined;
  const bytes = await toBytes(made);
  const name = definition.fileName?.(project, ctx) ?? project.title;
  const fileName = fileNameFor(name, untitled, definition.extension);
  return { fileName, bytes, type: definition.mimeType };
}
