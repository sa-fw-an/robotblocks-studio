# ai plugin

**Ask**: one chat with an AI about the open project, in four modes. The **Helper** answers
questions, gives hints for bugs, and makes or changes a project from a wish; the **Builder** does
what you say in the project itself; the **Tune maker** makes a tune and changes it with a few words;
**Reflection** talks with a mentor about a finished project. Ask uses the shared server's `ai` server feature
(`serverFeature: 'ai'` in `plugin.ts`), which calls an AI provider with a key that stays there. The window hides Ask until the server offers it.

## Blocks

| Palette               | Blocks                                                                                                                                                                                                                   |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Tools (`tools.tools`) | `debugger` (Start, trigger `tool`): a click opens Ask as the Helper. `tune-maker` (Start, trigger `tool`): a click opens Ask as the Tune maker. `reflection` (Start, trigger `tool`): a click opens Ask for a Reflection |

The three blocks keep their released names; `ask-modes.ts` reads which one opened Ask.

## Ask

- One tool, `ask` (`tools/ask-view.tsx`), that first opens docked as a column beside the blocks
  (`opensDocked`). The **Ask AI** button in the toolbar (`toolbar.end`, speech bubble icon) opens it too.
- **Modes**: a list on top picks Helper, Builder, Tune maker or Reflection. Each mode keeps its own chat while
  Ask is open, so switching back finds it as it was. **New chat** empties the chat of the mode
  shown, and stops its answer, as closing Ask does. It is off only while nothing has been asked.
- **Save the chat** (`chat-file.ts`) downloads the chat of the mode shown as a text file: each
  message under who said it, with the program or tune the AI made.
- **Starters** (`tools/chat-starters.tsx`): a few things to ask fill a blank chat. A starter sends its
  own words, and they go once the chat has begun. The Helper's suit the project (`starter-names.ts`):
  ideas while it has only a start block, else up to 4, a hint first, with Fix it once a block has
  failed. Reflection's is Start talking; **Sum up now** shows over the box after the first answer.

## The chat

Every mode shares one chat look (`tools/chat-window.tsx`):

- The **log** (`tools/chat-log.tsx`): a list with `role="log"`, so a screen reader hears each new
  message. It scrolls to the newest.
- **While the AI works** (`tools/thinking-card.tsx`), a card at the end says "Thinking…", then more
  after 10 seconds, 45 seconds and 2 minutes: only how long it takes, which is all the app knows.
- **Stop** takes the place of Send while the AI works, and stops the server's model too.
- **No answer** (`tools/unanswered-card.tsx`): when it was stopped or failed, the message stays, and a
  card under it says why. **Try again** shows when that could help, so not for a wrong key. **Edit
  the message** puts its words back in the box. A new message takes its place.
- **Answers** (`answer-parts.ts`, `tools/answer-text.tsx`): a model's words are shown as text,
  never as HTML. Only two marks are read: lines that start with `- ` or `* ` make a list, and `**words**`
  are bold. An empty line starts a new paragraph.
- **Block links** (`block-links.ts`): bold words that name blocks in the project are buttons that
  make those blocks glow in the workspace (`api.tools.showBlock`).
- The **box** (`tools/chat-input.tsx`): a text box that grows a little as you type, with an arrow
  Send button. Enter sends, Shift+Enter starts a new line, and Enter while an input method builds a
  word, like Japanese, picks the word instead. **Send** is off while the box is empty or only spaces.
- One **status line** (`role="status"`) says why Ask is off, or what Ask did. Under the
  box, one line says that undo takes back anything Ask puts in. The first time, a notice says to write nothing private.
- **No chat is kept** (`tools/use-chat.ts`), only Reflection's summary. The server keeps nothing: the
  app sends the newest turns each time, up to a set size (`chat-history.ts`).

## Asking

- **Switching off:** while Ask is open, it follows the `ai` feature (`tools/use-ai-check.ts`). While
  that is off, Ask shows `whyOff`'s words, and the starters and Send are off.
- `askAi` (`ask-ai.ts`) posts JSON to one route of the server, like `/ai/debug`, and waits up to
  370 seconds: the server answers within 360, however many models it asks. The server's safe word for a problem, like
  `bad-key` or `too-many-today`, becomes words of this plugin's own, under `problems` in `text/`.
  An answer cut short by the model's token limit (`too-long`) is never shown.

## The Helper

- **What it sends** (`ask-assistant.ts`, to `/ai/debug`): every block that is on, with its
  words and how it is written (`listPlugins`), what the app can do (`api.actions.list()`), the plugins that are off, the app's language, the open project written as code, the project file itself, the last
  error, and the chat. The AI's earlier programs go back inside its messages.
- **The error** (`run-failures.ts`, `debug-question.ts`): the project's last block that failed since Play, sent
  like `music.note failed with emptySlot`.
- **Words or a program:** a question gets words, a bug gets a hint that leads to the fix, and a wish
  to make, change or fix a project gets a whole program in the code language.
- **A change on offer:** words that suggest a change come with `canChange` and no program. Under
  them, **Make this change** asks for it, as if the learner said yes; the program comes next.
- **Learn more:** the server may give checked `links` (`[{ title, url }]`), shown under the words as
  links that open in a new tab. Only a plain web address is kept.
- **Reading the program:** when the `code` service can't read it, the problem goes back to the model
  once, unseen. Still unreadable, the message shows the problem, and the learner can ask again.
- **The card** under a program (`tools/made-card.tsx`): **Put it in my project** and **Show the code**.
- **Put it in my project** (`tools/use-put-program.ts`): in a project with blocks of the learner's own
  the card first asks, in place, **Where should it go?** with **Replace my stack**, **Add as a new stack** and
  **Cancel**. Then the `code` service puts the blocks in, in one edit step, so one undo takes them
  back, and Ask presses Play (`api.tools.play`).

## The Builder

- **What it does** (`ask-builder.ts`, to `/ai/build`): it sends what the Helper sends, and may name one of
  the app's own actions (open each tool, save each file type, a new project). The answer
  says what to do, and the app does it at once: undo, stop, clear, new blocks, a title, an action, play.
- **Trying first** (`try-program.ts`): a program is read, its names are checked (`lost-names.ts`: an action, turtle or
  instrument nobody made, also in a stack that waits for a click), then it runs unseen for up to 60 seconds of its time.
  A problem goes back to the AI, up to 3 tries. One that can't be read never goes in; blocks changed meanwhile are left alone.
- **Doing it** (`builder-steps.ts`): `carryOut` does each thing and gives a line for it, shown with a
  tick, or with why not. It can't press things in an open tool or change settings. Clearing and new blocks are one edit step each, so one undo takes one back.
- **From another mode:** an answer with `needsBuilder` shows **Let the Builder do it**
  (`tools/ask-button.tsx`), which switches here and sends the same words.

## The Tune maker

- Each wish or change, like "a happy tune in C", then "slower" or "add a second part", goes to
  `/ai/tune` with the chat (`ask-tune.ts`). The AI's tunes go back inside its messages, so a change
  starts from the last tune. The server asks for a tune in ABC notation (plain text sheet music) of
  single notes, in one voice or two, and checks the app's ABC reader can read it.
- The answer shows the AI's words, **Put it in my project**, **Show the ABC** and **Play the tune**.
  A tune is always added beside the blocks, so it never asks where.
- **Play the tune** (`tune-preview.ts`, `tools/use-tune-player.ts`) plays it before it is in the
  project, through the `sound` service's `playPreview`, and turns into **Stop** while it plays.
  Each part plays on its own instrument, or the piano.
- **Put it in my project** (`tune-song.ts`) reads the tune with the ABC reader Import music has,
  from the `import-abc` plugin (`listReaders`), then adds it with the `import-song` service's
  `addSong`: one Start stack for each voice, in one edit step. A tune the reader can't read is said
  in the reader's own words, and nothing is added. The tune is data: it is only read, never run.

## Reflection

- **Start talking** sends the project and the blocks' words (`program-outline.ts` writes its outline too: one block a
  line by its full name with its slot values, blocks in a mouth indented), its title, the mentor,
  the whole talk (up to 24 messages) and what the learner said last time they would try next, to
  `/ai/reflect` (`ask-mentor.ts`). The mentor asks one question at a time; it never praises or grades.
- **Stamps:** each mentor question comes with its `kind`, `engagement` and `simplified`. They go
  back with that question every time, since the server decides each next turn from them.
- **Floor request:** an answer with no words means the server had no usable question, so Ask asks
  one of its own simple questions (`reflect.floor` in `text/`), with the stamps the server gave.
- **The end:** `{ end: { nextStep } }` ends the talk with a short closing that repeats the
  learner's next step. The next step is kept for the tool (`toolWindow.save`) and sent with the next
  talk. After it, New chat starts another talk.
- **Mentor** picks who talks: the guide (the whole project), music or code. It goes with each message.
- **Sum up now**, after at least one answer, asks for a short note of the talk, shown under a
  **Summary** title. The mentor's last question, not answered yet, is left out of what is sent.
- **The summary is kept** in the project's plugin data (`kept-summary.ts`) by one edit step. It
  shows before the next talk, says that whoever gets the project can read it, and can be removed.

## Needs

- `tools`: the Tool blocks palette.
- `server-check`: to know whether the server has the `ai` feature, and to call it.
- `import-song`: its `listReaders` and `addSong`, to turn a tune into blocks.
- `import-abc`: so Import music has its ABC reader.
- `sound` (optional): to play a tune before it is added. Without it, Play the tune doesn't show.
- `code`: all about the blocks, how they are written, the project as code, reading a program and putting it in
  the project.

## Services it gives

None.

## Messages it sends

None.
