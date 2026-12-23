import type { Response } from 'express';
import type { Reply } from '../json.ts';
import type { ShareLimits } from '../shares.ts';
import { countUnsentAnswers } from '../unsent-answers.ts';
import { NO_CONTENT, SERVER_FULL } from './replies.ts';

/** Sends the reply `makeReply` gives as JSON. */
export type SendAnswer = (response: Response, makeReply: () => Reply) => void;

/** `send` for small answers, and `sendBig` for whole projects and files, which wait while too much is unread. */
export function makeAnswers(mostUnsent: ShareLimits): { send: SendAnswer; sendBig: SendAnswer } {
  const unsent = countUnsentAnswers(mostUnsent);
  const send: SendAnswer = (response, makeReply) => {
    const reply = makeReply();
    if (reply === NO_CONTENT) {
      response.writeHead(reply.status).end();
      return;
    }
    const answer = Buffer.from(JSON.stringify(reply.body));
    unsent.hold(response, answer.length);
    response.writeHead(reply.status, {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    });
    response.end(answer);
  };
  return {
    send,
    sendBig(response, makeReply) {
      send(response, () => (unsent.isFullFor(response) ? SERVER_FULL : makeReply()));
    },
  };
}
