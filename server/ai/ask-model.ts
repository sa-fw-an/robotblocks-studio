import type { AiConfig } from './ai-config.ts';
import { anthropicCall, isAnthropicCutShort, readAnthropicText } from './anthropic-style.ts';
import type { ModelAnswer, ModelProblem, ModelRequest, ProviderCall } from './model-types.ts';
import { isOpenAiCutShort, openAiCall, readOpenAiText } from './openai-style.ts';

// A model on a laptop, like one in Ollama, can take this long for a short answer.
const MODEL_WAIT_MS = 60_000;

function problemOf(status: number): ModelProblem {
  if (status === 401 || status === 403) return 'bad-key';
  if (status === 404) return 'model-not-found';
  // Free tiers answer 429 when one caller asks too much, and 503 when everyone does.
  if (status === 429 || status === 503) return 'provider-busy';
  if (status >= 400 && status < 500) return 'refused';
  return 'provider-down';
}

// No network, a wrong address and a provider too slow to answer all mean the same: it is down.
async function send(call: ProviderCall): Promise<Response | undefined> {
  try {
    return await fetch(call.url, {
      method: 'POST',
      headers: call.headers,
      body: JSON.stringify(call.body),
      signal: AbortSignal.timeout(MODEL_WAIT_MS),
    });
  } catch {
    return undefined;
  }
}

async function readAnswer(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    // A body that is not JSON is an answer of the wrong shape.
    return undefined;
  }
}

/** Asks the configured model, in its provider's style, and gives its answer as text, or why there is none. */
export async function askModel(config: AiConfig, request: ModelRequest): Promise<ModelAnswer> {
  const isAnthropic = config.style === 'anthropic';
  const response = await send(
    isAnthropic ? anthropicCall(config, request) : openAiCall(config, request),
  );
  if (response === undefined) return { problem: 'provider-down', detail: 'no answer in time' };
  if (!response.ok) {
    return { problem: problemOf(response.status), detail: `HTTP ${String(response.status)}` };
  }
  const answer = await readAnswer(response);
  // A thinking model can spend the whole limit thinking: half a sentence is not shown as an answer.
  if (isAnthropic ? isAnthropicCutShort(answer) : isOpenAiCutShort(answer)) {
    return { problem: 'too-long', detail: 'the answer ran out of tokens' };
  }
  const text = isAnthropic ? readAnthropicText(answer) : readOpenAiText(answer);
  if (text === undefined || text.trim() === '') {
    return { problem: 'bad-answer', detail: 'no words in the answer' };
  }
  return { text: text.trim() };
}
