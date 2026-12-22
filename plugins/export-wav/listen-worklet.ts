// This file runs in the browser's audio thread, whose own words TypeScript does not know.
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}
declare function registerProcessor(name: string, processor: new () => AudioWorkletProcessor): void;

// Sent about ten times a second: often enough to lose nothing you hear at the end.
const BATCH_FRAMES = 4096;

// Hands every sample it hears to the page, silence too, so a rest keeps its length.
class Listener extends AudioWorkletProcessor {
  private batch = [new Float32Array(BATCH_FRAMES), new Float32Array(BATCH_FRAMES)];
  private filled = 0;

  // The browser calls this for every 128 frames of sound.
  process([heard = []]: Float32Array[][]): boolean {
    for (const [side, channel] of heard.entries()) this.batch[side]?.set(channel, this.filled);
    this.filled += 128;
    if (this.filled === BATCH_FRAMES) {
      this.port.postMessage(this.batch);
      this.batch = [new Float32Array(BATCH_FRAMES), new Float32Array(BATCH_FRAMES)];
      this.filled = 0;
    }
    return true;
  }
}

registerProcessor('listener', Listener);
