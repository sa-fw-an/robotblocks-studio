# The ai feature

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
limit (300 to 800 tokens), so it may run out and give no answer (`too-long`). The openai style
names that limit `max_tokens`, which most providers know; newer OpenAI models want
`max_completion_tokens` instead: set `AI_TOKENS_FIELD=max_completion_tokens` for them.

When an answer stops because it ran out of tokens (`finish_reason` `length`, or Anthropic's
`stop_reason` `max_tokens`), the half answer is never shown: the problem is `too-long`, and the app
asks the owner to choose a model that doesn't think first, or to set `AI_REASONING_EFFORT`. That
setting (`none`, `minimal`, `low`, `medium` or `high`) is sent as `reasoning_effort` in the openai
style; each provider takes some of the values. Gemini, through its OpenAI-compatible address:

```sh
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_MODEL=gemini-3.5-flash-lite
AI_REASONING_EFFORT=none
```

## Free models we tried

On free tiers these worked best, in this order:

- Groq `openai/gpt-oss-120b`: the best hints and tunes.
- Groq `openai/gpt-oss-20b`.
- Gemini `gemini-3.5-flash-lite`, with `AI_REASONING_EFFORT=none`.

Free tiers often answer "busy" (HTTP 429 or 503). The server gives `provider-busy`, and the app
says the AI is busy and to try again in a minute.

## Its parts

- `ask-model.ts`: `askModel(config, { system, messages, maxTokens })` sends one call in the
  provider's style (`openai-style.ts`, `anthropic-style.ts`) with plain `fetch`, waits up to 60
  seconds (the app waits 130, enough for two asks: change both together), and gives the model's words, or a safe word for the problem: `bad-key`,
  `model-not-found`, `provider-busy`, `refused`, `provider-down`, `bad-answer`, `too-long` or
  `no-credit`. `no-credit` is a 402, or an error whose code or type says the account has run out
  (OpenAI's `insufficient_quota`, `credit_balance_exhausted`, `billing_hard_limit_reached`;
  Anthropic's `billing_error`): asking again won't help, unlike `provider-busy`. The key and the
  provider's own words never reach the app; the server writes only the problem and the HTTP status.
- `child-safe.ts`: the rules every tool gives the model first. The learner may be a child.
- `ai-route.ts`: one tool's route. Each caller may ask 10 times a minute (`../rate-limit.ts`), or
  gets 429 `too-many`; a caller quiet for a minute is forgotten. Behind a proxy, set `TRUST_PROXY`,
  or everyone shares one limit; a body with a field missing or too long gets 400 `bad-request`; a provider's
  problem gets 502 with its safe word. When the tool can't use the model's words, like a tune the app
  can't read, the model is asked once more, told what was wrong; still wrong is 502 `bad-answer`.
- `abc-check.ts`: what the app's ABC reader can read: a meter like `M:4/4` or `M:C`, a `K:` key
  line, notes after it, and only the marks ABC uses. A sharp written `#` or a flat written as a
  letter `b`, like `Bb`, is a problem to send back.

Its routes, one for each AI tool (`*-tool.ts`):

| Route | Body | Answer |
| --- | --- | --- |
| `POST /ai/debug` | `{ outline, error, question }`: the program as plain text, its error (or `''`) and the learner's question (or `''`) | `{ answer }`: a hint that explains |
| `POST /ai/tune` | `{ wish }`: what tune to make, like "a happy tune in C" | `{ abc }`: the tune in ABC notation, from its `X:` line, that passes `abc-check.ts`; else 502 `bad-answer` |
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
