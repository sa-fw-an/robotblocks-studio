import { defineBlock } from '@rbs/plugin-api';
import memory from '../memory';
import type { SensorsService } from '../sensor-state';

// Like v3's input block: an answer that reads as a number is kept as one.
function readAnswer(answer: string): number | string {
  const number = Number(answer);
  return answer.trim() !== '' && Number.isFinite(number) ? number : answer;
}

export default defineBlock({
  name: 'ask',
  palette: 'sensors',
  shape: 'command',
  slots: { question: { type: 'text', default: '' } },
  *run(ctx, { question }) {
    const sensors = ctx.service<SensorsService>('sensors');
    const questionId = sensors.ask(question);
    yield* ctx.waitUntilTrue(() => sensors.answerOf(questionId) !== undefined);
    ctx.memory(memory).answer = readAnswer(sensors.answerOf(questionId) ?? '');
  },
});
