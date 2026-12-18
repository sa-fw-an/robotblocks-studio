/** Draws a small copy of the stage into the tray's thumbnail: every canvas layer of the stage, bottom to top. */
export function drawStageThumbnail(thumbnail: HTMLCanvasElement, stage: Element | null): void {
  const context = thumbnail.getContext('2d');
  if (context === null || stage === null) return;
  // A layer not laid out yet has no size, and drawing it would throw.
  const layers = [...stage.querySelectorAll('canvas')].filter(
    (layer) => layer.width > 0 && layer.height > 0,
  );
  const first = layers[0];
  if (first === undefined) return;
  thumbnail.height = Math.round((thumbnail.width * first.height) / first.width);
  for (const layer of layers) context.drawImage(layer, 0, 0, thumbnail.width, thumbnail.height);
}
