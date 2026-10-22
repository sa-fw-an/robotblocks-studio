import { definePlugin } from '@rbs/plugin-api';
import type { ExporterDefinition } from '@rbs/plugin-api';
import { svgToPng } from './svg-to-png';

// The base draws the blocks, since only the editor knows how they look (11 §6.2).
const SVG_EXPORTER: ExporterDefinition = {
  name: 'svg',
  label: 'export-blocks-image.svgLabel',
  extension: 'svg',
  mimeType: 'image/svg+xml',
  run: (_project, ctx) => Promise.resolve(ctx.blocksPicture()),
};

const PNG_EXPORTER: ExporterDefinition = {
  name: 'png',
  label: 'export-blocks-image.pngLabel',
  extension: 'png',
  mimeType: 'image/png',
  run: (_project, ctx) => svgToPng(ctx.blocksPicture()),
};

export default definePlugin({ exporters: [SVG_EXPORTER, PNG_EXPORTER] });
