# The ai feature

The AI tools ask an AI model through the server, so the key stays in `server/.env`. It works with
any **AI provider** (the service or local program that runs the model) in one of two styles, set by
`AI_STYLE`:

- `openai`: Chat Completions, which OpenAI, Groq, OpenRouter, Together, Ollama, LM Studio and vLLM
  all take. A call goes to `AI_BASE_URL/chat/completions`.
- `anthropic`: Anthropic's Messages API. A call goes to `AI_BASE_URL/messages`.

It is on when `AI_BASE_URL` and `AI_MODEL` are filled in; `AI_API_KEY` may stay empty for a
provider on your own computer. [.env.example](../.env.example) has the lines for each provider, like
`AI_MODEL=openai/gpt-oss-20b` for Groq. Model names change: check your provider's list of models
before you choose one; a name it no longer has gives `model-not-found`.

Which model to choose, thinking models, and **backup** models for when the first is busy or used up:
[choose-a-model.md](choose-a-model.md).

## Its parts

- `ask-model.ts`: `askModel(config, { system, messages, maxTokens })` sends one call in the
  provider's style (`openai-style.ts`, `anthropic-style.ts`) with plain `fetch`, waits up to 180
  seconds, or 45 (at most half of `AI_SECONDS_PER_ASK`) when another model can take over, and gives the model's words, without a closed `<think>` part at their start, or a safe word for the problem: `bad-key`, `model-not-found`, `provider-busy`, `refused`, `provider-down`, `bad-answer`, `too-long`,
  `no-credit` or `stopped`. `no-credit` is a 402, or an error whose code or type says the account has run out
  (OpenAI's `insufficient_quota`, `credit_balance_exhausted`, `billing_hard_limit_reached`;
  Anthropic's `billing_error`): asking again won't help, unlike `provider-busy`. The key and the
  provider's own words never reach the app; the server writes only the problem and the HTTP status.
- **Stop:** when the app closes the connection, like when the learner presses Stop, `askModel` ends its
  call at once and asks nothing more, and the server writes `stopped`. The ask still counts.
- **Time:** one ask takes at most 360 seconds, or fewer with `AI_SECONDS_PER_ASK`, every model and second try
  included (`ai-limits.ts`): then the app gets the first words if the tool can show them, else `provider-down`.
  The app waits 370: change both together. A proxy in front may end a request sooner, as Cloudflare does after
  125 seconds with no answer: set fewer seconds than that, like 100, or the learner never gets the server's own words.
- `safe-rules.ts`: the rules every tool gives the model first. The learner may be a tutor, or a student of any age.
- `ai-route.ts`: one tool's route. It checks the limits first (`ai-limits.ts`), shared by every
  tool, so a caller over them costs nothing: each caller may ask 10 times a minute and 100 times a
  day, and everyone's asks together may take 500 calls to the providers a day, unless `AI_PER_MINUTE`, `AI_PER_CALLER_DAILY` or `AI_DAILY_TOTAL` says otherwise. Over them is 429 `too-many`, `too-many-today` or `all-used-today`. One ask can take more than one call,
  like a second try or a backup's: each counts. Then it reads the body: a field missing or too long
  gets 400 `bad-request`, and a prompt over 145000 characters is never sent (413). Counts are kept in
  memory, start again each day (UTC) and when the server starts, and count callers by
  `callerGroup`, so behind a proxy set `TRUST_PROXY`, or everyone shares one limit. A provider's
  problem gets 502 with its safe word. When the tool can't use the model's words, like a tune the app
  can't read, the model is asked once more, told what was wrong; still wrong is 502 `bad-answer`,
  unless the tool can show the words anyway (`toReplyAnyway`), as the Helper can: then the app
  reads them and says what is wrong. If asking again fails, like a busy provider, such a tool gets
  the first words.
- With no other model left to ask, `ask-model.ts` also waits when a busy provider (429) says to come
  back within 40 seconds (`Retry-After` or `retry-after-ms`), then asks once more. Free tiers count tokens a minute, so a second ask often
  needs this.
- `chat-messages.ts`: reads a chat the app sent, `[{ role: 'learner' | 'ai', text }]`, as the
  model's messages. It must end with the learner's message; too many messages, one of the learner's
  that is too long, or a blank one, get 400. A long one of the AI's is cut: the learner can't shorten it.
- `abc-check.ts`: what the app's ABC reader can read: a meter like `M:4/4` or `M:C`, a `K:` key
  line, notes after it, and only the marks ABC uses. A sharp written `#` or a flat written as a
  letter `b`, like `Bb`, is a problem to send back.
- `newest-ask.ts`: the learner's newest message, not the one the app writes when it can't read a program (`isFix`),
  and the last line the model reads: which language to answer in. A sentence is answered in its own language, a word
  or two in the app's (`language`).
- `code-rules.ts`: how the app's code language is written (the language of the Code tool), with
  recipes for notes, drums, shapes and a whole program, each only when its plugin is on, and how to read the list of blocks.
- `craft-rules.ts`: how to make music and pictures worth keeping, like counting bars and drawing from back to front, with a
  whole song as an example. Models copy what they are shown, so the example matters more than the rules.
- `block-specs.ts`, `block-list.ts`: the blocks. The server keeps no list of them: the app sends every plugin that
  is on, with each block's label, palette, shape, slots, mouths, help, search words and how it is written
  (the `code` plugin's `listPlugins`). So a new block, a changed help line or a plugin that is off needs no change here.
  `writeBlockList` gives each block one line, like `playNote(value='1/4', {do}) // note: Plays the blocks inside for this long.`
  The limits on it are in `sent-words.ts`, far above the app's longest words and lists in any language, so nothing of
  the app's is cut (`apps/studio/tests/block-facts.test.ts` checks). A list too long for the ask gives way to the short one.
  `offPlugins`, the plugins that are off, are told as names to turn on when a wish needs one. An app from before this list sends only `guide`, a short list
  without meanings: then blocks go by their short names, and the check says nothing about unknown ones.
- `search.ts`, `search-words.ts`: finds the blocks, tools or examples that best match a question (BM25 search), by
  their labels, help and search words. For the Builder, a tool comes with the mark that opens it. To make "faster" find a block, add it to that block's `searchWords`. Only a
  few everyday words are translated here, for languages whose blocks have no search words of their own. Chinese,
  Japanese and Thai have no spaces between words, so Node's `Intl.Segmenter` splits them.
- `examples.ts`: the app's example projects, read from `apps/studio/examples` when the server starts, so there is no
  copy. The two that best match go to the model as outlines, never one that uses a block that is off.
- `project-reader.ts`, `render-project.ts`, `project-check.ts`: a project file read as a tree, then
  written as text for the model (a heading for each stack that says when it runs, one block a line
  by its label, a run of plain notes on one line, like `notes sol4 1/4, fa4 1/4`), and checked for
  common mistakes: no start block, loose stacks, unknown blocks, silent notes, empty slots, and
  actions used but not made, or made but not used. At most 20 are told. A project over 5000 blocks
  or 100 levels deep is not read: the model is told it is too big to show, and still answers (Reflection: from the app's `outline`).
- `prompt-text.ts`: someone else may have made a project, so its text is data. A name from it stays on
  one line of 40 characters, it can't end the part of the prompt marked as data, and none of it goes
  in the system message. The same goes for the lists of blocks and tools the app sends.
- `learn-links.ts`, `take-links.ts`: checked places to learn more, like Chrome Music Lab or
  musictheory.net, offered to the Helper by the words of the question. The model may link at most
  two; the server takes every link out of its words, keeps the checked ones in `links`, and drops
  any other address, also from Reflection's and Tune's words.
- `debug-rules.ts`, `debug-context.ts`, `debug-tool.ts`: the Helper. Its rules: answer a question
  with a hint, or write a whole program for a wish, with a "Try it yourself:" line; how to write a
  program like the example projects; and `[[change]]`, which ends words that suggest a change, so
  the app can offer to make it (`canChange`). `HONEST` comes last: when no block or action does what was asked, the
  answer starts by saying so, and calls the closest thing by its own name. Its sentence keeps a gap, since a
  model repeats an example even when the app has that block.
- `build-rules.ts`, `build-tool.ts`, `app-actions.ts`: the Builder. Its last line, `[[do: ]]`, names
  what the app must do: `add` (the program goes beside the blocks), `clear`, `play`, `stop`, `undo`, or
  one of the app's own actions, which the app sent. Any other name is dropped, and an answer without the
  line goes back once, so the AI never says it did something nobody did. Stacks to add that the project has already are left out (`new-stacks.ts`); when nothing in the program is new, it goes back, then is refused (502 `bad-answer`). When the model saw only a part of the project, a
  rewrite would lose the rest, so it goes back too, then is refused (413 `too-big`). The Helper and the Tune
  maker end with `[[builder]]` when only the Builder can do it (`needsBuilder`).
- `reflect-*.ts`: Reflection, a short talk that only asks: one question at a time about what the
  learner made, what took longest, what changed and what they want to try next. It never praises,
  grades or answers for them, and their words are data. Each turn is one model call that gives the
  question as JSON with its reads of the learner (`reflect-guard.ts` reads it, and checks the
  question has a letter, is under 200 characters and is one line). The server decides the turn from
  those reads and the kinds of the turns before (`reflect-policy.ts`): a simpler question, then a
  choice of two or three parts for a stuck learner, the offer to stop after 4 answers (or sooner for
  one who seems checked out), two more questions for one who wants more, then the question about
  next time, whose answer ends the talk with their own words. A reply it can't use is a **floor
  request**: no words, and the app asks a question of its own; three in a row end the talk.
- `code-check.ts`: the mistakes models make most in the code language (variables, functions of
  their own, the loop counter in a value, a block that needs a stack of its own inside another), to send back once. The app reads the program again with
  its own reader, which knows every rule, and asks once more itself.

Its routes, one for each AI tool (`*-tool.ts`):

| Route | Body | Answer |
| --- | --- | --- |
| `POST /ai/debug` | `{ guide, code, error, messages }`: the short list of blocks (up to 40000 characters), the open project as code (up to 20000), its last error (or `''`, cut to 1000 characters) and the chat (up to 12 messages; the learner's up to 2000 characters, the AI's cut to 12000), ending with the learner's. May add `plugins` (`[{ name, title, description, blocks }]`: every block that is on, as `block-specs.ts` reads it), `offPlugins` (`[{ name, title, description }]`), `language` (the app's, like `pt-BR`), `isFix: true` on a message the app wrote about the AI's program, `appActions` (as in `/ai/build`), `project` (the project file, for the check and the outline) and `borrowCode` (another project as code, to borrow from) | `{ answer }`: words, like a hint that leads to a fix; with `code` when the model wrote a whole program in a fenced code block, `canChange: true` when the words offer a change, and `links` (`[{ title, url }]`) to checked places |
| `POST /ai/build` | The body of `/ai/debug`, and `appActions` (`[{ name, words, about }]`; `about`, one line on what it is for, may be left out): what the app can do. May add `isUntouched: true` while the project holds only the app's first blocks | `{ answer, isAdded, actions }`: words, whether the program is only new stacks, and the names of what to do, from the list above and `appActions`; with `code` for a program and `title` for a new title |
| `POST /ai/tune` | `{ messages }`: the chat, like "a happy tune in C" then "slower" (up to 12 messages, of which the newest 16000 characters are sent) | `{ abc, answer }`: the tune in ABC notation, from its `X:` line, that passes `abc-check.ts`, and the model's words before it; else 502 `bad-answer` |
| `POST /ai/reflect` | `{ outline, mentor, messages, isEnding }`: the project's blocks (up to 20000 characters, the first 8000 sent), the mentor (`guide`, `music` or `code`: the kind of work), the whole talk (up to 24 messages of up to 2000 characters, 20000 in all, mentor and learner by turns, mentor first) and whether to sum up. Each mentor message sends back the `kind`, `engagement` and `simplified` the server gave it (left out, it is a plain question). May add `project` (read in place of `outline`), `plugins`, `title` (cut to 200 characters), `spentSeconds` and `previousNextStep` (cut to 2000) | A turn: `{ answer, kind, engagement, simplified, isOpen, peopleAdjacent }`; a floor request has no `answer`. The end: `{ end: { reason, nextStep, asked } }`, `reason` being `learner-done`, `disengaged`, `budget` or `guard-exhausted`. With `isEnding`: `{ answer }`, a short note of the talk, with no praise |

The server keeps nothing of a chat: the app sends its newest turns each time (Reflection: the whole talk, since its turns are counted).

An ask may be 36000 tokens, with 4000 to 8000 of them for the answer (`BIG_REQUEST` in `debug-fit.ts`;
about 3.5 characters a token). It has room for the whole project, which the Builder needs to change it, for
`craft-rules.ts`, and for the list of every block with its meaning: 53000 characters in English with every plugin on,
up to 60000 in other languages (a test in `apps/studio/tests/block-facts.test.ts` fails over 65000). After it come the 6 blocks and tools that best match the question, since a model
misses a block in the middle of a long list. A free tier that counts tokens a minute takes fewer such asks a minute.

Some free tiers refuse (413, `refused`) an ask that big, like Groq's, which takes 8000 tokens a minute, answer
limit included. Then the same question is asked again in 7000 tokens or fewer (`toSmallRequest`), with 2000 to
4000 for the answer and no `craft-rules.ts`. In place of the whole list it has the short one, and the
same 6 with their meanings. When the project doesn't fit, it is sent smaller, step by step: as
an outline; its first 8 stacks of 4 lines; only the used plugins' blocks; no list but the 6 that match;
only the newest message, with the project cut to what is left. The rules always go whole.

Try it with Ollama, on your own computer, with no key:

```sh
ollama pull llama3.2
# in server/.env:
#   AI_BASE_URL=http://localhost:11434/v1
#   AI_MODEL=llama3.2
pnpm server
curl http://localhost:8787/health   # "features": ["ai"]
```
