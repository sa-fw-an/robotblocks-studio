# ai plugin

AI tools for learners: the AI Debugger gives a hint when a program goes wrong. Every tool asks
the shared server's `ai` server feature, which calls an AI provider; the key stays on the server,
and the app never calls a provider itself.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `debugger` (Start, trigger `tool`): a click opens the AI Debugger |

Settings › Tools… opens each tool too.

## How it works

- **Switching off:** when a tool opens, it asks the `server-check` service whether the server has
  the `ai` feature (`tools/use-ai-check.ts`). While it is off, the tool shows `whyOff`'s words and
  its button is off. Nothing else in the app changes.
- **Asking** (`ask-ai.ts`): `askAi` posts JSON to one route of the server, like `/ai/debug`, and
  waits up to 70 seconds. The server's safe word for a problem, like `bad-key` or `too-many`, becomes
  words of this plugin's own, under `problems` in `text/`.
- **Answers** (`answer-parts.ts`, `tools/answer-text.tsx`): a model's answer is shown as text,
  never as HTML. Only two marks are read: lines that start with `- ` make a list, and `**words**`
  are bold. An empty line starts a new paragraph.
- **Status:** each tool has one status line (`role="status"`), so screen readers hear "Thinking…",
  the answer being ready, or the problem.

## The AI Debugger

- **The program** (`program-outline.ts`): the project as plain text, one block a line by its full
  name with its slot values, like `music.note value="1/4"`. Blocks in a mouth sit indented under the
  mouth's name, and a plugged-in Value is written in brackets. A project longer than 16000
  characters is cut short.
- **The error** (`run-failures.ts`): the plugin listens to `run.blockFailed` and keeps the last
  block that failed until the next Play (`run.started`). Its line in the outline ends with
  `<- red:` and the error code, and the error is sent too, like `music.note failed with emptySlot`.
- **The question:** what the learner types, up to 500 characters, or nothing.
- **The hint:** the server asks the model to explain what goes wrong in a few short sentences, then
  give one hint or question that leads to the fix, not the whole answer.

## Needs

- `tools`: the Tools palette.
- `server-check`: to find the server and know whether it has the `ai` feature.

## Services it gives

None.

## Messages it sends

None.
