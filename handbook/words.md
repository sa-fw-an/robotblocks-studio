# Words

Use these exact words in code, tests and pages. One word for one thing. If a word you need isn't here, ask before you make one up.

## Blocks

| Word | Means | Don't say |
|---|---|---|
| **block** | One piece you snap into a program, like `repeat`. | brick, node |
| **full name** | `plugin.block`, like `turtle.forward`. Never changes once released. | id |
| **stack** | A top block and everything below and inside it. | script, chain |
| **shape** | Where a block connects. Six of them: Command, Holder, Start, End, Value, Yes/No. | type, kind |
| **Command** | Snaps above and below, like `forward`. | statement |
| **Holder** | A Command with one or more mouths, like `repeat`. | C-block, clamp |
| **mouth** | The space inside a Holder or Start. One mouth is called `do`. | body, clamp |
| **Start** | Wraps its whole stack, like `start` or `when I receive`. | hat |
| **End** | Nothing goes below it, like `stop`. | cap |
| **Value** | Plugs into a slot and gives back a value, like `random`. | reporter |
| **Yes/No** | A Value that gives yes or no, like `and`. | boolean block |
| **slot** | An editable space on a block, like the `4` in `repeat 4`. | argument, input, field |
| **lazy slot** | A slot worked out only when the block asks, like the test in `while`. | |
| **palette** | A group of blocks with one colour, like Graphics. | category, drawer |
| **template** | A palette entry that drops in a small ready-made stack. | macro |
| **picker** | The small window that opens to choose a slot's value. | widget |
| **quick picks** | The ready-made choices a picker offers. | presets |
| **trigger** | What starts a Start block: Play, a call, a tool click, or a named trigger. | event |
| **code shape** | How the Code tool writes one block as JavaScript: its method name or sign, slot order and mouths, made from the block's definition. | |
| **placeholder** | A grey block that keeps a block whose plugin is off or unknown. | ghost |

## Plugins

| Word | Means | Don't say |
|---|---|---|
| **plugin** | One folder that adds one feature. | module, extension |
| **base** | Everything in `base/`. Knows nothing about features. | core, framework |
| **needs** | Plugins that must be on before this one starts. | dependencies |
| **optional needs** | Plugins this one uses if they are on. | |
| **service** | Functions one plugin shares with others. "Do this for me." | helper, manager |
| **message** | A note that something happened, like `logic.printed`. | event, signal |
| **`api`** | The object a plugin gets in `start`. Its only way to reach the base. | context |
| **`ctx`** | The object a block's `run` gets. | context |
| **run hooks** | Functions the engine calls at moments of a run: `prepare`, `reset`, `threadStarted`, `stopped`. | callbacks |
| **preset** | A ready-made set of plugins, like Music or Art. | profile, mode |
| **text key** | A short name like `turtle.forward.label` that finds words in `text/`. | string id |
| **block menu item** | An item a plugin adds to the menu of one kind of block. Choosing it makes one edit step. | context action |
| **colour name** | A name like `turtle.graphics` that a theme turns into a real colour. | |

## Projects

| Word | Means | Don't say |
|---|---|---|
| **project** | One piece of work: blocks, stacks, settings, files. | document, sketch |
| **edit step** | One change to the project that can be undone. The only way it changes. | action, command |
| **plugin data** | Project-wide data one plugin owns, like logic's variables. | |
| **save point** | A named copy of the whole project, kept in this browser, to restore later. | snapshot, commit (a **version** is Planet's) |
| **asset** | A sound or picture file in a project. | attachment |
| **upgrade step** | Code that turns a plugin's old saved data into today's form. | migration |

## Running

| Word | Means | Don't say |
|---|---|---|
| **thread** | One running stack, with its own run time and memory. | process, task |
| **run time** | A thread's time in seconds, counted by the engine. | |
| **thread memory** | A plugin's values for one thread, like the turtle it drives. | state |
| **shared memory** | A plugin's values for the whole run. | global state |
| **headless run** | A run with no screen and no waiting, for exports and tests. | |
| **booking** | Something a block asks to happen at a run time, like a note or a line. | |
| **red block** | A block that failed: it turns red with a kind message. | |

## Server

| Word | Means | Don't say |
|---|---|---|
| **server** | The optional local program in `server/` that some plugins call, like for sharing projects. The app works without it. | backend, API |
| **server feature** | One part of the server with its own routes, like sharing projects. It is on when its lines in `server/.env` are filled in. | service, module |
| **server address** | Where the app finds the server, like `http://localhost:8787`. A plugin reads it with `api.server.address()`. | server URL |
| **route** | One thing the server answers, by method and path, like `GET /health`. | endpoint |
| **Planet** | The server feature for sharing projects: publish, find, open and remix them. | gallery, community |
| **owner key** | The secret Planet gives back when you publish. Only it can update or delete that project. | password, token |
| **version** | One saved state of a project on Planet, numbered from 1, with a short message. The window calls it a *saved moment*; **Save this moment** adds one. | commit, revision |
| **tracked** | A project here linked to one of yours on Planet, so Save this moment adds a version to it. **Start tracking** publishes it. | synced |
| **Time travel** | Planet's list of a project's versions, newest first, to open one or go back to it. | history panel |
| **remix** | A changed copy of someone's shared project, published as a new project that records where it came from. | fork |
| **AI provider** | The service or program on your computer that runs an AI model, like OpenAI or Ollama. The server calls it; the app never does. | AI backend, LLM API |
| **code guide** | The list of every block the code knows, as method, slots and mouths, that the `code` service gives an AI model so it writes only blocks the app has. | schema, API reference |
| **mentor** | The AI that talks with the learner in AI Reflection: a guide for the whole project, or one for its music or its code. | bot, assistant |
