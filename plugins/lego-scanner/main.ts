import { definePlugin } from '@rbs/plugin-api';
import legoScannerBlock from './blocks/lego-scanner';
import { ScannerView } from './tools/scanner-view';

export default definePlugin({
  blocks: [legoScannerBlock],
  tools: [
    {
      name: 'scanner',
      title: 'lego-scanner.title',
      icon: 'camera',
      view: ScannerView,
      minWidth: 520,
      minHeight: 420,
    },
  ],
});
