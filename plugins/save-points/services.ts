/** The `save-points.restore` service: puts a save file in place of the open project, the way Restore does. */
export type SavePointsRestoreService = {
  /** Reads the save file, upgrades included, and puts it in place of the open project in one edit step, so Undo brings the work before it back. Gives back the problem, like `damaged`, when it can't be read. */
  restore(saveFile: Uint8Array): Promise<string | undefined>;
};
