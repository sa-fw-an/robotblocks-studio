import type { PluginInfo } from '@rbs/plugin-api';

export default {
  name: 'qr-code',
  version: 1,
  api: 2,
  title: 'qr-code.title',
  description: 'qr-code.description',
  icon: 'qrCode',
  needs: [],
  group: 'app',
} satisfies PluginInfo;
