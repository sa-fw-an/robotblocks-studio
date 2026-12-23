import { useState } from 'react';
import { forgetSession, readSession } from '../own-projects';
import { SIGN_IN } from '../planet-request';
import type { Answer } from '../planet-request';
import type { Planet } from './use-planet';

/** Sends an account form and keeps it open until the server takes it. `problem` is the text key of what went wrong. */
export function useSending() {
  const [problem, setProblem] = useState<string | null>(null);
  const [isSending, setSending] = useState(false);
  async function send<Value>(
    call: () => Promise<Answer<Value>>,
    take: (value: Value) => void,
  ): Promise<void> {
    // A second press while the first is on its way would count as a second try.
    if (isSending) return;
    setSending(true);
    setProblem(null);
    const answer = await call();
    setSending(false);
    if (answer.isOk) take(answer.value);
    else setProblem(answer.problem);
  }
  const clear = () => {
    setProblem(null);
  };
  return { problem, isSending, send, clear };
}

// The routes for signing in name both boxes; a form with only a password can say which one is wrong.
function aboutPassword<Value>(answer: Answer<Value>): Answer<Value> {
  if (answer.isOk || answer.problem !== 'problems.wrongPassword') return answer;
  return { isOk: false, problem: 'problems.notYourPassword' };
}

/** Calls the server as the signed-in person. A session that ended is forgotten, and the answer says to sign in. */
export async function callSignedIn<Value>(
  planet: Planet,
  call: (token: string) => Promise<Answer<Value>>,
): Promise<Answer<Value>> {
  const session = readSession(planet.state);
  if (session === undefined) return { isOk: false, problem: SIGN_IN };
  const answer = aboutPassword(await call(session.token));
  if (!answer.isOk && answer.problem === SIGN_IN) forgetSession(planet.state, session);
  return answer;
}
