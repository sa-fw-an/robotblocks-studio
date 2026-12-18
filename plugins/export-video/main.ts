import { definePlugin } from '@rbs/plugin-api';
import { makeVideo } from './make-video';
import { recordWhatSetting } from './record-setting';
import { RecordingLight } from './recording-light';
import {
  startRecordingState,
  stopRecording,
  toggleRecording,
  watchRecordButton,
} from './recording-state';

// Among the plugin buttons at the toolbar's end, before Help (850).
const RECORD_ORDER = 700;

export default definePlugin({
  exporters: [
    {
      name: 'mp4',
      label: 'export-video.label',
      extension: 'mp4',
      mimeType: 'video/mp4',
      // One render gives every stage and sound booking; the video is made from them faster than real time.
      run: (_project, ctx) => makeVideo(ctx),
    },
  ],
  pieces: [
    {
      name: 'record',
      space: 'toolbar.end',
      order: RECORD_ORDER,
      label: 'export-video.record.label',
      icon: 'record',
      view: RecordingLight,
      act: toggleRecording,
      watchButton: watchRecordButton,
    },
  ],
  settings: [recordWhatSetting],
  start(api) {
    startRecordingState(api);
  },
  stop(api) {
    stopRecording(api);
  },
});
