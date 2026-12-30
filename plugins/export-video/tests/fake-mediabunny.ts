// A stand-in for the mediabunny library: Node has no video encoder, so it keeps what it is given instead.

/** What this browser can encode, set by each test. */
export const encoders = { canEncodeVideo: true, canEncodeSound: true };

/** What was put in the file: each frame as `frame <run time>` and each sound piece as `sound <time>`, then `close <time>`, in `log`, the tracks, the sound pieces, and the file's Fast Start choice, and whether it was cancelled. */
export const written = {
  log: [] as string[],
  frameLengths: [] as number[],
  tracks: [] as string[],
  sounds: [] as { timestamp: number }[],
  fastStart: undefined as false | string | undefined,
  isCancelled: false,
};

/** The bytes of every finished file. */
export const FINISHED_FILE = new Uint8Array([0, 0, 0, 24]);

export function resetFake(): void {
  encoders.canEncodeVideo = true;
  encoders.canEncodeSound = true;
  written.log = [];
  written.frameLengths = [];
  written.tracks = [];
  written.sounds = [];
  written.fastStart = undefined;
  written.isCancelled = false;
}

export class Quality {
  constructor(readonly level: string) {}
}

export function canEncode(codec: string): Promise<boolean> {
  return Promise.resolve(codec === 'avc' && encoders.canEncodeVideo);
}

export function canEncodeAudio(codec: string): Promise<boolean> {
  return Promise.resolve(codec === 'aac' && encoders.canEncodeSound);
}

export class BufferTarget {
  buffer: ArrayBuffer | null = null;
}

export class Mp4OutputFormat {
  readonly fileExtension = '.mp4';
  constructor(options: { fastStart?: false | string } = {}) {
    written.fastStart = options.fastStart;
  }
}

export class Output {
  readonly target: BufferTarget;
  constructor(options: { target: BufferTarget }) {
    this.target = options.target;
  }
  addVideoTrack() {
    written.tracks.push('video');
  }
  addAudioTrack() {
    written.tracks.push('sound');
  }
  start() {
    return Promise.resolve();
  }
  cancel() {
    written.isCancelled = true;
    return Promise.resolve();
  }
  finalize() {
    this.target.buffer = FINISHED_FILE.slice().buffer;
    return Promise.resolve();
  }
}

export class CanvasSource {
  add(timestamp: number, length: number) {
    written.log.push(`frame ${timestamp}`);
    written.frameLengths.push(length);
    return Promise.resolve();
  }
}

export class AudioSample {
  constructor(readonly init: { timestamp: number }) {}
  close() {
    written.log.push(`close ${this.init.timestamp}`);
  }
}

export class AudioSampleSource {
  add(sample: AudioSample) {
    written.log.push(`sound ${sample.init.timestamp}`);
    written.sounds.push(sample.init);
    return Promise.resolve();
  }
}
