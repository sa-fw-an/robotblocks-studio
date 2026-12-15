# ai plugin

AI tools for learners, each a chat: the AI Debugger answers questions about the program, gives
hints for its bugs, and makes or changes a whole project from a wish; the AI Tune Maker makes a tune
and changes it with a few words; AI Reflection talks with a mentor about a finished project. Every
tool asks the shared server's `ai` server feature, which calls an AI provider; the key stays on the
server, and the app never calls a provider itself.

## Blocks

| Palette | Blocks |
|---|---|
| Tools (`tools.tools`) | `debugger` (Start, trigger `tool`): a click opens the AI Debugger. `tune-maker` (Start, trigger `tool`): a click opens the AI Tune Maker. `reflection` (Start, trigger `tool`): a click opens AI Reflection |

Settings › Tools… opens each tool too.

## The chat

All three tools share one chat look (`tools/chat-window.tsx`):

- A toolbar with **New chat**, which empties the chat (a reply still on its way is dropped).
- The **log** (`tools/chat-log.tsx`): a list with `role="log"` and `aria-live="polite"`, so a
  screen reader hears each new message. The learner's messages are soft cards at the end of the
  line, the AI's at the start. While the AI thinks, a "Thinking…" line shows at the end. The log
  scrolls to the newest message. Before the first message, the tool says what it can do.
- **Answers** (`answer-parts.ts`, `tools/answer-text.tsx`): a model's words are shown as text,
  never as HTML. Only two marks are read: lines that start with `- ` make a list, and `**words**`
  are bold. An empty line starts a new paragraph.
- The **box** (`tools/chat-input.tsx`): a text box that grows a little as you type. Enter sends,
  Shift+Enter starts a new line, and Enter while an input method builds a word, like Japanese,
  picks the word instead. **Send** is off while the box is empty or only spaces.
- One **status line** (`role="status"`) says why the tool is off, a problem, or what the tool did.
- **Nothing is kept** (`tools/use-chat.ts`): the chat lives only in the open window. The server keeps
  nothing either: the app sends the newest turns each time, at most a set count and number of
  characters (`chat-history.ts`), oldest dropped first. A failed ask leaves the chat as it was and
  gives the words back to the box, so you can send them again.

## Asking

- **Switching off:** when a tool opens, it asks the `server-check` service whether the server has
  the `ai` feature (`tools/use-ai-check.ts`). While it is off, the tool shows `whyOff`'s words and
  Send is off.
- `askAi` (`ask-ai.ts`) posts JSON to one route of the server, like `/ai/debug`, and waits up to
  130 seconds: the server may ask the model twice, 60 seconds each, and wait a little when the
  provider is busy. The server's safe word for a problem, like `bad-key` or `too-many`, becomes
  words of this plugin's own, under `problems` in `text/`. An answer cut short by the model's token
  limit (`too-long`) is never shown.

## The AI Debugger

- **What it sends** (`ask-assistant.ts`, to `/ai/debug`): the guide to the code language, the open
  project written as code, the last error, and the chat, all from the `code` service. The guide is
  every block's method with its slots, made from the blocks that are on, so the model writes only
  blocks the app has. The AI's earlier programs go back inside its messages, so "make it faster"
  changes the last program.
- **The error** (`run-failures.ts`, `debug-question.ts`): the plugin listens to `run.blockFailed`
  and keeps the last block that failed until the next Play (`run.started`). It is sent like
  `music.note failed with emptySlot`.
- **Words or a program:** for a question the AI answers in words, and for a bug it gives a hint
  that leads to the fix, not the fix. For a wish to make, change or fix a project, it writes a
  whole program in the code language.
- **Reading the program:** the app reads it with the `code` service. If it can't be read, the
  problem goes back to the model once, unseen, for a fixed program. Still unreadable, the message
  shows the problem, and the learner can ask again.
- **The card** under a program (`tools/made-card.tsx`): **Put it in my project**, and **Show the
  code**, which shows the program as text a keyboard can scroll.
- **Put it in my project** (`tools/use-put-program.ts`): a project with blocks first asks
  **Replace my blocks**, **Add beside them** or **Cancel** (`tools/put-question.tsx`), as opening a
  file does. Then the `code` service puts the blocks in, in one edit step, so one undo takes them
  back, and the tool presses Play (`api.tools.play`).

## The AI Tune Maker

- Each wish or change, like "a happy tune in C", then "slower" or "add a second part", goes to
  `/ai/tune` with the chat (`ask-tune.ts`). The AI's tunes go back inside its messages, so a change
  starts from the last tune. The server asks for a tune in ABC notation (plain text sheet music) of
  single notes, in one voice or two, and checks the app's ABC reader can read it.
- The answer shows the AI's words, **Put it in my project**, and **Show the ABC**.
- **Put it in my project** (`tune-song.ts`) reads the tune with the ABC reader Import Music has,
  from the `import-abc` plugin (`listReaders`), then adds it with the `import-song` service's
  `addSong`: one Start stack for each voice, in one edit step. A tune the reader can't read is said
  in the reader's own words, and nothing is added. The tune is data: it is only read, never run.

## AI Reflection

- **Start talking** sends the project's outline (`program-outline.ts`: one block a line by its full
  name with its slot values, blocks in a mouth indented) to `/ai/reflect` (`ask-mentor.ts`). The
  mentor says what it thinks the project does and asks one question; each answer gets one kind thing
  said about it and the next question.
- **Mentor** picks who talks: the guide (the whole project), music or code. It goes with each message.
- **Sum up now**, after at least one answer, asks for a summary: a short list of what you made and
  learned, and one idea to try next, shown under a **Summary** title. The mentor's last question, not
  answered yet, is left out of what is sent. After the summary the talk is over: New chat starts
  another.

## Needs

- `tools`: the Tools palette.
- `server-check`: to know whether the server has the `ai` feature, and to call it.
- `import-song`: its `listReaders` and `addSong`, to turn a tune into blocks.
- `import-abc`: so Import Music has its ABC reader.
- `code`: the guide to the code language, the project as code, reading a program and putting it in
  the project.

## Services it gives

None.

## Messages it sends

None.
