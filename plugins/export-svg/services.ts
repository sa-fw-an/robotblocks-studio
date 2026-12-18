/** The `export-svg` service: saving the stage while a program runs, for export-svg's own block. */
export type ExportSvgService = {
  /** When the live run is heard at this run time, saves the stage's drawing as an SVG file, with or without its background. A headless render, like an export, saves nothing. */
  saveWhenHeard(fileName: string, runTime: number, hasBackground: boolean): void;
};
