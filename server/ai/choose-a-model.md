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

## A backup model

A free tier is often full and answers busy (HTTP 429 or 503): the server gives `provider-busy`,
and the app says the AI is busy and to try again in a minute. `AI_BACKUP_MODEL` names
a second model, the **backup**, that gets the question when the first one is busy, used up for the day,
down, or has not answered in 45 seconds. Then the first one **rests** (`model-rest.ts`): for a minute
the backup is asked before it, and each time it still can't answer the rest doubles, up to an hour. So a used-up
day does not slow down every question. Rests are kept in memory.

A backup may be on another provider: give it `AI_BACKUP_BASE_URL` and `AI_BACKUP_API_KEY`, and
`AI_BACKUP_STYLE`, `AI_BACKUP_TOKENS_FIELD` or `AI_BACKUP_REASONING_EFFORT` where it differs. A line
left empty is the same as the first provider's, except the key: an address without its own key
stops the server from starting, so the first key is never sent there. Gemini first, then Groq:

```sh
AI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai
AI_API_KEY=your Gemini key
AI_MODEL=gemini-3.5-flash-lite
AI_REASONING_EFFORT=none
AI_BACKUP_BASE_URL=https://api.groq.com/openai/v1
AI_BACKUP_API_KEY=your Groq key
AI_BACKUP_MODEL=openai/gpt-oss-120b
AI_BACKUP_REASONING_EFFORT=low
```

On the same provider the name is enough. NVIDIA's free models, with a thinking one first and a backup:

```sh
AI_BASE_URL=https://integrate.api.nvidia.com/v1
AI_MODEL=moonshotai/kimi-k3.1-pro
AI_REASONING_EFFORT=low
AI_BACKUP_MODEL=nvidia/nemotron-3.5-lightning-30b-a3b
```

## Amazon Bedrock

Amazon Bedrock works through its OpenAI-style address, with a Bedrock API key:

```sh
AI_BASE_URL=https://bedrock-runtime.us-east-1.amazonaws.com/openai/v1
AI_API_KEY=your Bedrock API key
AI_MODEL=openai.gpt-oss-120b-1:0
AI_TOKENS_FIELD=max_completion_tokens
```
