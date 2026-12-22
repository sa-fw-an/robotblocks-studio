import { definePlugin } from '@rbs/plugin-api';
import legoScannerBlock from './blocks/lego-scanner';
import { ScannerView } from './tools/scanner-view';

// A window opens at its smallest size, so this fits the buttons and the key's eight rows.
const MIN_WIDTH = 560;
const MIN_HEIGHT = 640;

export default definePlugin({
  blocks: [legoScannerBlock],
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
