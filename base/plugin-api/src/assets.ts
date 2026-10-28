import type { ProjectAsset } from './project';

/** A picture, sound or data file a user adds, before it is in the project (05 §3.4). */
export type AddedFile = { name: string; type: string; bytes: Uint8Array };

/** The project's added pictures, sounds and data files, kept in this browser by content (05 §3.4, 10 §7.1). */
export type AssetsApi = {
  /** Keeps the bytes in this browser and gives back the project entry: equal bytes always give the same entry. Put it in the project with an `addAsset` change. Refuses a file over 20 MB, or one that isn't a common picture or sound, JSON or plain text (05 §12). */
  store(file: AddedFile): Promise<ProjectAsset>;
  /** A project asset's bytes, or undefined when this browser doesn't have them, so its block shows "missing file" (05 §12). */
  read(asset: ProjectAsset): Promise<Uint8Array | undefined>;
};
