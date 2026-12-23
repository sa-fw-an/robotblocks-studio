/** One message of a talk with the model: the learner's side (`user`) or the model's own (`assistant`). */
export type ModelMessage = { role: 'user' | 'assistant'; text: string };

/** What a tool asks the model: its rules, the talk so far, and the longest answer it wants, in tokens. */
export type ModelRequest = { system: string; messages: ModelMessage[]; maxTokens: number };

/** Why the model gave no answer, as a word safe to send to the app: never the key or the provider's own words. */
export type ModelProblem =
  | 'bad-key'
  | 'model-not-found'
  | 'provider-busy'
  | 'refused'
  | 'provider-down'
  | 'bad-answer'
  | 'too-long'
  | 'no-credit'
  | 'stopped'
  | 'all-used-today';

/** The model's answer as text, or why there is none, with a detail for whoever runs the server, like `HTTP 401`. */
export type ModelAnswer = { text: string } | { problem: ModelProblem; detail: string };

/** One call to a provider: where to send it, its headers and its JSON body. */
export type ProviderCall = { url: string; headers: Record<string, string>; body: unknown };
