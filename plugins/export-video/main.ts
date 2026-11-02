import { definePlugin } from '@rbs/plugin-api';
import { makeVideo } from './make-video';

export default definePlugin({
  exporters: [
    {
      name: 'mp4',
      label: 'export-video.label',
      extension: 'mp4',
      mimeType: 'video/mp4',
      // One render gives every stage and sound booking; the video is made from them faster than real time (07 §13.2).
      run: (_project, ctx) => makeVideo(ctx),
    },
  ],
});
