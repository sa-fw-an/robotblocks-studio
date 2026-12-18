// The recorder hands over what it has every this often, so a long recording is never one huge piece.
const PIECE_MILLISECONDS = 200;
// WebM first, as most browsers record it; Safari records only MP4.
const VIDEO_TYPES = ['video/webm', 'video/mp4'];

/** The first kind of video file this browser can record, or undefined when it can't record video. */
export function findVideoType(): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  return VIDEO_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
}

/** The file ending for a recorded video's type, like `webm` for `video/webm;codecs=vp8`. */
export function extensionOf(type: string): string {
  return type.startsWith('video/mp4') ? 'mp4' : 'webm';
}

/** A recording that runs until `finish`, which stops it and gives back the whole video. */
export type LiveRecorder = { finish(): Promise<Blob> };

/** Starts recording a stream, pictures and sound, with the browser's own MediaRecorder. */
export function startRecorder(stream: MediaStream, type: string): LiveRecorder {
  const recorder = new MediaRecorder(stream, { mimeType: type });
  const pieces: Blob[] = [];
  recorder.addEventListener('dataavailable', (event) => {
    if (event.data.size > 0) pieces.push(event.data);
  });
  recorder.start(PIECE_MILLISECONDS);
  const wholeVideo = () => new Blob(pieces, { type: recorder.mimeType });
  return {
    finish: () =>
      new Promise((resolve) => {
        // A stream that ended by itself has stopped the recorder already.
        if (recorder.state === 'inactive') {
          resolve(wholeVideo());
          return;
        }
        recorder.addEventListener(
          'stop',
          () => {
            resolve(wholeVideo());
          },
          { once: true },
        );
        recorder.stop();
      }),
  };
}
