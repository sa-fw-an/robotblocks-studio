# Server

A small local server for the plugins that need one, like sharing projects or asking an AI model. The app works without it: those plugins switch off when no server answers. How a plugin finds the server and switches off: [server-backed-plugins.md](../handbook/server-backed-plugins.md).

It is plain Node and TypeScript. It uses only Node's built-in parts (`node:http` and friends), never a library. Node runs the `.ts` files as they are, by stripping the types.

## Run it

```sh
cp server/.env.example server/.env   # once; fill in what you need
pnpm server
```

It listens at <http://127.0.0.1:8787>, which only this computer can reach. Check it with:

```sh
curl http://127.0.0.1:8787/health
```

```json
{ "ok": true, "features": [] }
```

`features` lists the features that are on.

## Settings

Node reads `server/.env` when the server starts (its `--env-file-if-exists` flag). Every variable is in [.env.example](.env.example), with what it does. `server/.env` holds secrets, like an AI key, so git never keeps it. Neither does `server/data/`.

| Variable | What |
|---|---|
| `PORT` | The port. Default 8787. |
| `HOST` | Who can reach the server. Default `127.0.0.1`: this computer only. `0.0.0.0` lets other computers on the network in. |
| `ALLOWED_ORIGINS` | The app pages allowed to call the server, split by commas. Default: the dev app and the preview. |
| `TRUST_PROXY` | `yes` when the server sits behind a proxy, like a tunnel or a web server in front of it. Then a caller's address is the first one in the proxy's `X-Forwarded-For` header. Default: off. |
| others | Each feature reads its own, like `AI_MODEL`. |

## Files

| File | What |
|---|---|
| `main.ts` | Reads the settings and starts listening. |
| `config.ts` | Reads `PORT`, `HOST`, `ALLOWED_ORIGINS` and `TRUST_PROXY`, and keeps the rest for the features. |
| `start-server.ts` | Makes the HTTP server: CORS, finding the route, reading the body, answering. |
| `routes.ts` | The types of a route and a feature, and `findHandler`. |
| `json.ts` | Reading a JSON body and sending a JSON answer. |
| `cors.ts` | The headers that let an allowed app page read the answers. |
| `features.ts` | The list of every feature. |
| `routes/` | One file for each feature, plus `health.ts`. |
| `ai/` | The `ai` feature's parts: asking any AI provider, and each AI tool's question. |

## Add a server feature

A server feature is one file in `routes/`. It has a name, and gives its routes only when its variables are filled in:

```ts
import type { Feature } from '../routes.ts';

export const echo: Feature = {
  name: 'echo',
  makeRoutes(environment) {
    const word = environment.ECHO_WORD;
    if (word === undefined || word === '') return null;
    return {
      'GET /echo': () => Promise.resolve({ status: 200, body: { word } }),
      'POST /echo': (request) => Promise.resolve({ status: 200, body: { got: request.body ?? null } }),
    };
  },
};
```

Then:

1. Add it to the list in `features.ts`.
2. Add its variables to `.env.example`, each with a comment.
3. Add a test in `tests/`. `tests/server.test.ts` shows how to start the server on a free port and call it.

How routes work:

- A route's key is a method and a path, like `'GET /health'`. Paths match exactly; for a part that changes, use the query, like `/projects?id=12`, read with `request.url.searchParams`.
- A call with any method but `GET` must send `content-type: application/json`, and come from a page in `ALLOWED_ORIGINS` or from no page at all, like `curl` or another program on this computer. Anything else gets 403. This stops another website from making the person's browser change things on the server: a page can't send JSON to another site without the browser asking the server first.
- `request.body` is the JSON the app sent, already read, or `undefined`. It comes from outside: check it before you use it.
- `request.callerAddress` is the caller's network address, like `127.0.0.1`, to limit how often one caller may ask. Behind a proxy every call comes from the proxy, so all callers share one address, unless `TRUST_PROXY=yes`. Only set it when a proxy is really there: any caller can write `X-Forwarded-For`.
- Answer `{ status, body }`. The server sends the body as JSON.
- If a route throws, or anything else fails while answering (like a caller hanging up mid-body), the server answers 500 with `{ "error": "server-error" }` when it still can, and keeps running. Broken JSON gets 400, a body over 5 MB gets 413 as soon as the server sees it is too big, and the connection closes, an unknown route gets 404.
- Keep a feature's files in `DATA_DIR` (default `server/data/`).

`node:sqlite` is built into Node 26, so a feature that keeps many records can use it without a library.

## The ai feature

The AI tools ask an AI model through the server, so the key stays in `server/.env`. It works with
any **AI provider** (the service or local program that runs the model) in one of two styles, set by
`AI_STYLE`:

- `openai`: Chat Completions, which OpenAI, Groq, OpenRouter, Together, Ollama, LM Studio and vLLM
  all take. A call goes to `AI_BASE_URL/chat/completions`.
- `anthropic`: Anthropic's Messages API. A call goes to `AI_BASE_URL/messages`.

It is on when `AI_BASE_URL` and `AI_MODEL` are filled in; `AI_API_KEY` may stay empty for a
provider on your own computer. `.env.example` has the lines for each provider, like
`AI_MODEL=openai/gpt-oss-20b` for Groq. Model names change: check your provider's list of models
before you choose one; a name it no longer has gives `model-not-found`.

Choose a plain chat model. A reasoning model (OpenAI's o-series and GPT-5, or a Claude model with
thinking on) thinks before it answers, and its thinking counts towards each tool's small answer
limit (300 to 800 tokens), so it may run out and give no answer (`bad-answer`). The openai style
names that limit `max_tokens`, which most providers know; newer OpenAI models want
`max_completion_tokens` instead: set `AI_TOKENS_FIELD=max_completion_tokens` for them.

- `ai/ask-model.ts`: `askModel(config, { system, messages, maxTokens })` sends one call in the
  provider's style (`openai-style.ts`, `anthropic-style.ts`) with plain `fetch`, waits up to 60
  seconds, and gives the model's words, or a safe word for the problem: `bad-key`,
  `model-not-found`, `provider-busy`, `refused`, `provider-down` or `bad-answer`. The key and the
  provider's own words never reach the app; the server writes only the problem and the HTTP status.
- `ai/child-safe.ts`: the rules every tool gives the model first. The learner may be a child.
- `ai/ai-route.ts`: one tool's route. Each caller may ask 10 times a minute (`rate-limit.ts`), or
  gets 429 `too-many`; a caller quiet for a minute is forgotten. Behind a proxy, set `TRUST_PROXY`,
  or everyone shares one limit; a body with a field missing or too long gets 400 `bad-request`; a provider's
  problem gets 502 with its safe word.

Its routes, one for each AI tool (`ai/*-tool.ts`):

| Route | Body | Answer |
| --- | --- | --- |
| `POST /ai/debug` | `{ outline, error, question }`: the program as plain text, its error (or `''`) and the learner's question (or `''`) | `{ answer }`: a hint that explains |
| `POST /ai/tune` | `{ wish }`: what tune to make, like "a happy tune in C" | `{ abc }`: the tune in ABC notation, from its `X:` line, with a `K:` line; else 502 `bad-answer` |
| `POST /ai/reflect` | `{ outline, messages, isEnding }`: the project, the talk so far (up to 8 messages, mentor and learner by turns, mentor first, none blank) and whether to sum up | `{ answer }`: the mentor's next question, or the summary |

The server keeps nothing of a talk: the app sends the whole talk each time.

Try it with Ollama, on your own computer, with no key:

```sh
ollama pull llama3.2
# in server/.env:
#   AI_BASE_URL=http://localhost:11434/v1
#   AI_MODEL=llama3.2
pnpm server
curl http://localhost:8787/health   # "features": ["ai"]
```

## Test

```sh
pnpm vitest run server
```
