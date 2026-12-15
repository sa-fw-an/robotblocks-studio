# ai plugin

AI tools for learners: the AI Debugger gives a hint when a program goes wrong, the AI Tune Maker
makes a tune from a few words, and AI Reflection talks about a finished project. Every tool asks
the shared server's `ai` server feature, which calls an AI provider; the key stays on the server,
and the app never calls a provider itself.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `debugger` (Start, trigger `tool`): a click opens the AI Debugger. `tune-maker` (Start, trigger `tool`): a click opens the AI Tune Maker. `reflection` (Start, trigger `tool`): a click opens AI Reflection |

Settings › Tools… opens each tool too.

## How it works

- **Switching off:** when a tool opens, it asks the `server-check` service whether the server has
  the `ai` feature (`tools/use-ai-check.ts`). While it is off, the tool shows `whyOff`'s words and
  its button is off. Nothing else in the app changes.
- **Asking** (`ask-ai.ts`): `askAi` posts JSON to one route of the server, like `/ai/debug`, with
  the `server-check` service's `call`, and waits up to 130 seconds: the server may ask the model twice, 60 seconds each. The server's safe
  word for a problem, like `bad-key` or `too-many`, becomes words of this plugin's own, under `problems` in `text/`. An answer cut short by the model's token
  limit (`too-long`) is never shown; the words say to pick a model that doesn't think first.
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

## The AI Tune Maker

- **The wish:** what tune to make, like "a happy tune in C", up to 500 characters, sent to
  `/ai/tune`. The server asks the model for a tune in ABC notation (plain text sheet music) of one
  voice and single notes, and checks the app's ABC reader can read it; if not, it asks the model once
  more with what was wrong.
- **The tune** shows as ABC text in a box a keyboard can reach and scroll.
- **Add to project** (`tune-song.ts`) reads the tune with the ABC reader Import Music has, from the
  `import-abc` plugin (`listReaders`), then adds it with the `import-song` service's `addSong`: one
  Start stack for each voice, in one edit step, so one undo takes it back. A tune the reader can't
  read is said in the reader's own words, and nothing is added. The tune is data: it is only read,
  never run.

## AI Reflection

- **The talk** (`tools/use-reflection.ts`): **Start talking** sends the project's outline to
  `/ai/reflect`. The mentor (the model) says what it thinks the project does and asks one question.
  Each answer goes back with the whole talk, and the mentor says one kind thing about it and asks
  the next question: what you made and why, what was hard, what you learned, what you would try next.
- **The end:** after the third answer, or on **Sum up now**, the mentor sums up instead: a short list
  of what you made and learned, and one idea to try next. **Talk again** starts over. A talk sent to
  sum up always ends with an answer: on **Sum up now**, the mentor's last question, not answered
  yet, is left out of it, but stays in the window.
- **Nothing is kept:** the talk lives only in the open window. The server keeps nothing either; the
  app sends the whole talk each time.
- **Send** is off while the answer box is empty or only spaces; the server refuses a blank message
  too. So is **Make a tune** in the AI Tune Maker. The AI Debugger may be asked with an empty box.
- A failed ask leaves the talk as it was, with the answer still in its box, so you can send it again.
- The talk is a list with `role="log"`, so a screen reader hears each new message.

## Needs

- `tools`: the Tools palette.
- `server-check`: to know whether the server has the `ai` feature, and to call it.
- `import-song`: its `listReaders` and `addSong`, to turn a tune into blocks.
- `import-abc`: so Import Music has its ABC reader.

## Services it gives

None.

## Messages it sends

None.
