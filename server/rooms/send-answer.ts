import type { ServerResponse } from 'node:http';
import type { Reply } from '../json.ts';
import { NO_CONTENT, SERVER_FULL } from './replies.ts';
import { UNREAD_ANSWER_MS } from './room-limits.ts';

/** Sends the reply `makeReply` gives as JSON. */
export type SendAnswer = (response: ServerResponse, makeReply: () => Reply) => void;

/** `send` for small answers, and `sendBig` for whole projects and files. The answers callers have not taken yet
 * are counted, so slow readers of big ones can't fill the memory. */
export function makeAnswers(mostUnsentBytes: number): { send: SendAnswer; sendBig: SendAnswer } {
  let unsentBytes = 0;
  const send: SendAnswer = (response, makeReply) => {
    const reply = makeReply();
    if (reply === NO_CONTENT) {
      response.writeHead(reply.status).end();
      return;
    }
    const answer = Buffer.from(JSON.stringify(reply.body));
    unsentBytes += answer.length;
    response.on('close', () => {
      unsentBytes -= answer.length;
    });
    // Node closes the connection when nothing moves for this long.
    response.setTimeout(UNREAD_ANSWER_MS);
    response.writeHead(reply.status, {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    });
    response.end(answer);
  };
  return {
    send,
    sendBig(response, makeReply) {
      send(response, () => (unsentBytes > mostUnsentBytes ? SERVER_FULL : makeReply()));
    },
  };
}
