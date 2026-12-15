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
thinking on) thinks before it answers, and its thinking counts towards each tool's answer
limit (300 to 8000 tokens), so it may run out and give no answer (`too-long`). The openai style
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
  can't read, the model is asked once more, told what was wrong; still wrong is 502 `bad-answer`,
  unless the tool can show the words anyway (`toReplyAnyway`), as the AI Debugger can: then the app
  reads them and says what is wrong. If asking again fails, like a busy provider, such a tool gets
  the first words.
- `ask-model.ts` also waits when a busy provider (429) says to come back within 40 seconds
  (`Retry-After`), then asks once more. Free tiers count tokens a minute, so a second ask often
  needs this.
- `chat-messages.ts`: reads a chat the app sent, `[{ role: 'learner' | 'ai', text }]`, as the
  model's messages. It must end with the learner's message; too many or too long messages, or a
  blank one, get 400.
- `abc-check.ts`: what the app's ABC reader can read: a meter like `M:4/4` or `M:C`, a `K:` key
  line, notes after it, and only the marks ABC uses. A sharp written `#` or a flat written as a
  letter `b`, like `Bb`, is a problem to send back.
- `code-rules.ts`: how the app's code language is written (the language of the Code tool), with
  recipes for notes, drums, shapes and a whole program. The app sends the list of every block (the
  `code` plugin's guide) with each ask, since blocks change with the plugins that are on.
- `code-check.ts`: the mistakes models make most in the code language (variables, functions of
  their own, the loop counter in a value), to send back once. The app reads the program again with
  its own reader, which knows every rule, and asks once more itself.

Its routes, one for each AI tool (`*-tool.ts`):

| Route | Body | Answer |
| --- | --- | --- |
| `POST /ai/debug` | `{ guide, code, error, messages }`: the code language's list of blocks (up to 40000 characters), the open project as code (up to 20000), its last error (or `''`) and the chat (up to 12 messages; the learner's up to 2000 characters, the AI's up to 12000) | `{ answer }`: words, like a hint that leads to a fix; or `{ answer, code }` when the model wrote a whole program in a fenced code block |
| `POST /ai/tune` | `{ messages }`: the chat, like "a happy tune in C" then "slower" (up to 12 messages) | `{ abc, answer }`: the tune in ABC notation, from its `X:` line, that passes `abc-check.ts`, and the model's words before it; else 502 `bad-answer` |
| `POST /ai/reflect` | `{ outline, mentor, messages, isEnding }`: the project, the mentor (`guide`, `music` or `code`), the talk so far (up to 20 messages, mentor and learner by turns, mentor first, none blank) and whether to sum up | `{ answer }`: the mentor's next question, or the summary |

The server keeps nothing of a chat: the app sends its newest turns each time.

A program ask is big: the rules and the list of blocks are about 5000 tokens, and a program about
1500 more. Groq's free tier allows 8000 tokens a minute, so a second ask in the same minute waits,
and a long chat about a big project may be refused (`refused`). A paid tier, or another provider,
has room to spare.

Try it with Ollama, on your own computer, with no key:

```sh
ollama pull llama3.2
# in server/.env:
#   AI_BASE_URL=http://localhost:11434/v1
#   AI_MODEL=llama3.2
pnpm server
curl http://localhost:8787/health   # "features": ["ai"]
```
