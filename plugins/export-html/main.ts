import { definePlugin } from '@rbs/plugin-api';
import type { ExporterDefinition } from '@rbs/plugin-api';

// The app builds the play-only page and puts the project in it as data (05 §11.4).
const HTML_EXPORTER: ExporterDefinition = {
  name: 'html',
  label: 'export-html.label',
  extension: 'html',
  mimeType: 'text/html',
  run: (_project, ctx) => ctx.playerPage(),
};

export default definePlugin({ exporters: [HTML_EXPORTER] });
