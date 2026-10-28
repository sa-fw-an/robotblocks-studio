import { defineBlock } from '@rbs/plugin-api';
import musicMemory from '../memory';
import { runMouthKeepingVolumes } from '../run-mouth-with';

const LOUDEST = 100;
const WHOLE_PERCENT = 100;

export default defineBlock({
  name: 'accent',
  palette: 'volume',
  shape: 'holder',
  slots: {
    change: {
      type: 'number',
      default: 25,
      rules: { min: -100 },
      quickPicks: [-25, -10, 10, 25, 50],
      whenBroken: 'fix',
    },
  },
  mouths: ['do'],
  // v3's "set relative volume": the notes inside, on every instrument and drum, are `change` percent louder (softer below 0), kept to 100.
  *run(ctx, { change }) {
    const scaled = (volume: number) =>
      Math.min((volume * (WHOLE_PERCENT + change)) / WHOLE_PERCENT, LOUDEST);
    const wasAccented = ctx.memory(musicMemory).isAccented;
    const signal = yield* runMouthKeepingVolumes(ctx, (thread) => {
      thread.isAccented = true;
      thread.volume = scaled(thread.volume);
      for (const volumes of [thread.instrumentVolumes, thread.drumVolumes]) {
        for (const name of Object.keys(volumes)) volumes[name] = scaled(volumes[name] ?? 0);
      }
    });
    ctx.memory(musicMemory).isAccented = wasAccented;
    return signal;
  },
});
