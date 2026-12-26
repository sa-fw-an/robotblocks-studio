import { definePlugin } from '@rbs/plugin-api';
import { QrCodePiece } from './qr-code-dialog';
import type { QrCodeService } from './services';
import { startShownCode } from './shown-code';

// It draws no button, only the dialog other plugins open, so its place in the toolbar doesn't matter.
const DIALOG_ORDER = 900;

export default definePlugin({
  pieces: [
    {
      name: 'dialog',
      space: 'toolbar.end',
      order: DIALOG_ORDER,
      label: 'qr-code.title',
      view: QrCodePiece,
    },
  ],
  start(api) {
    const shown = startShownCode(api);
    const service: QrCodeService = { show: shown.change };
    api.services.provide('qr-code', service);
  },
});
