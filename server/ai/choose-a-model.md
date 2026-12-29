# Choose an AI model

The settings below go in `server/.env`; [.env.example](../.env.example) has them all.

Choose a plain chat model, or set `AI_REASONING_EFFORT` for a thinking one. A reasoning model
(OpenAI's o-series and GPT-5, or a Claude model with thinking on) thinks before it answers, and its
thinking counts towards each tool's answer limit (300 to 4000 tokens), so it may run out and give no
answer (`too-long`). In the openai style, any `AI_REASONING_EFFORT` but `none` raises the limit to
at least 3000 tokens, room for a little thinking; a call never goes without a limit, since you pay
for every token. The openai style names that limit `max_tokens`, which most providers know; newer OpenAI models want
`max_completion_tokens` instead: set `AI_TOKENS_FIELD=max_completion_tokens` for them.

When an answer stops because it ran out of tokens (`finish_reason` `length`, or Anthropic's
`stop_reason` `max_tokens`), the half answer is never shown: the problem is `too-long`, and the app
asks whoever runs the server to choose a model that doesn't think first, or to set `AI_REASONING_EFFORT`. That
setting (`none`, `minimal`, `low`, `medium` or `high`) is sent as `reasoning_effort` in the openai
style; each provider takes some of the values.

## Backup models

A free tier is often full and answers busy (HTTP 429 or 503). A **backup** is a model that gets the
question when the ones before it are busy, used up for the day, down, ran out of tokens, or have not
answered in 45 seconds, or in half of `AI_SECONDS_PER_ASK` when that is less. There may be three, asked in this order: `AI_BACKUP_MODEL`, `AI_BACKUP_2_MODEL` and
`AI_BACKUP_3_MODEL`. Only when none can answer does the app say the AI is busy.

A model that was busy, used up, down, silent or stopped midway **rests** (`model-rest.ts`): for a minute the others are asked before it,
and each time it still can't answer the rest doubles, up to an hour. So a used-up day does not slow
down every question. Rests are kept in memory.

On the same provider the name is enough. A backup on another provider needs its own address and key,
like `AI_BACKUP_3_BASE_URL` and `AI_BACKUP_3_API_KEY`. Each may also have its own `STYLE`, `TOKENS_FIELD` and
`REASONING_EFFORT`. A line left empty is the same as the first model's, except the key: an address
without its own key stops the server from starting, so the first key is never sent there.

Three Gemini models, then one on Groq:

```sh
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_API_KEY=your Gemini key
AI_MODEL=gemini-4-hydrogen
AI_REASONING_EFFORT=low
AI_BACKUP_MODEL=gemini-3.8-flash
AI_BACKUP_2_MODEL=gemini-3.5-flash-lite
AI_BACKUP_2_REASONING_EFFORT=none
AI_BACKUP_3_BASE_URL=https://api.groq.com/openai/v1
AI_BACKUP_3_API_KEY=your Groq key
AI_BACKUP_3_MODEL=qwen/qwen3.8-27b
AI_BACKUP_3_REASONING_EFFORT=none
```

## Amazon Bedrock

Amazon Bedrock works through its OpenAI-style address, with a Bedrock API key:

```sh
AI_BASE_URL=https://bedrock-runtime.us-east-1.amazonaws.com/openai/v1
AI_API_KEY=your Bedrock API key
AI_MODEL=openai.gpt-oss-120b-1:0
AI_TOKENS_FIELD=max_completion_tokens
```
