import { definePlugin } from '@rbs/plugin-api';
import legoScannerBlock from './blocks/lego-scanner';
import { ScannerView } from './tools/scanner-view';

// A window opens at its smallest size, so this fits the buttons and the key's eight rows.
const MIN_WIDTH = 560;
const MIN_HEIGHT = 640;

// Do up to sol, the rows of the palette's scanner, above a kick drum.
const DO_TO_SOL = ['do', 're', 'mi', 'fa', 'sol'];

export default definePlugin({
  blocks: [legoScannerBlock],
  templates: [
    {
      name: 'lego-scanner',
      palette: 'tools.tools',
      block: {
        name: 'lego-scanner.lego-scanner',
        inside: {
          do: [
            ...DO_TO_SOL.map((name) => ({
              name: 'music.pitch',
              slots: { pitch: { name, octave: 4 } },
            })),
            { name: 'drums.play-drum', slots: { drum: 'kick' } },
          ],
        },
      },
      insteadOf: 'lego-scanner.lego-scanner',
    },
  ],
  tools: [
    {
      name: 'scanner',
      title: 'lego-scanner.title',
      icon: 'scanBlock',
      description: 'lego-scanner.toolLine',
      group: 'tools.bring',
      color: 'camera.camera',
      view: ScannerView,
      minWidth: MIN_WIDTH,
      minHeight: MIN_HEIGHT,
    },
  ],
});
