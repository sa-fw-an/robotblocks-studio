import { expect, test } from 'vitest';
import { bookHighlight, makeVisualQueue, takeDueHighlights } from '../src/visual-queue';

test('highlights of one thread at one time share one place in the queue', () => {
  const queue = makeVisualQueue();
  for (const block of ['a1', 'a2', 'a3']) bookHighlight(queue, 0.5, { thread: 1, block });

  expect(queue.highlights).toHaveLength(1);
  expect(takeDueHighlights(queue, 1)).toEqual([{ thread: 1, block: 'a3' }]);
});

test('highlights at other times or of other threads each keep their place', () => {
  const queue = makeVisualQueue();
  bookHighlight(queue, 0.5, { thread: 1, block: 'a1' });
  bookHighlight(queue, 0.5, { thread: 2, block: 'b1' });
  bookHighlight(queue, 0.5, { thread: 1, block: 'a2' });
  bookHighlight(queue, 0.75, { thread: 1, block: 'a3' });

  expect(queue.highlights).toHaveLength(4);
  expect(takeDueHighlights(queue, 0.5)).toEqual([
    { thread: 1, block: 'a2' },
    { thread: 2, block: 'b1' },
  ]);
});
