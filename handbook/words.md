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
| **mouth** | The space inside a Holder or Start, or inside a Value that measures blocks. One mouth is called `do`. | body, clamp |
| **Start** | Wraps its whole stack, like `start` or `when I receive`. | hat |
| **End** | Nothing goes below it, like `stop`. | cap |
| **Value** | Plugs into a slot and gives back a value, like `random`. | reporter |
| **Yes/No** | A Value that gives yes or no, like `and`. | boolean block |
| **slot** | An editable space on a block, like the `4` in `repeat 4`. | argument, input, field |
| **lazy slot** | A slot worked out only when the block asks, like the test in `while`. | |
| **palette** | A group of blocks with one colour, like Graphics. | category, drawer |
| **area** | A kind of skill the Statistics tool scores a project on, like rhythm. Each palette names the one its blocks count for. | |
| **template** | A palette entry that drops in a small ready-made stack. While a plugin it uses is off, the palette hides it. | macro |
| **project template** | A palette entry a plugin makes from the open project, like `do jump` for the action jump. | |
| **hide blocks** | Put every block out of sight, to perform or look at the drawing. The project stays the same. | collapse |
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
| **run hooks** | Functions the engine calls at moments of a run: `prepare`, `reset`, `rehearse`, `threadStarted`, `stopped`. | callbacks |
| **preset** | A ready-made set of plugins, like Music or Art. | profile, mode |
| **plugin group** | A heading Settings › Blocks and tools lists plugins under: Blocks, Tools, Files, The app, or Other. A plugin names its own in `plugin.ts`. | category |
| **text key** | A short name like `turtle.forward.label` that finds words in `text/`. | string id |
| **block menu item** | An item a plugin adds to the menu of one kind of block. Choosing it makes one edit step. | context action |
| **colour name** | A name like `turtle.graphics` that a theme turns into a real colour. | |

## Window

| Word | Means | Don't say |
|---|---|---|
| **rail** | The thin column that takes the side panel's place while it is hidden: a button that shows the panel again, one for each palette, then Tools and Add. | sidebar, nav |
| **Add menu** | The menu Add opens, at the foot of the side panel or the rail: More blocks, More tools, then what plugins add to the project, like a picture. | add panel |
| **tools list** | Every tool the plugins add, in its tool group. The Tools tab shows it. | tools menu |
| **select mode** | On after Select blocks is pressed: a tap selects a block instead of running it, and a drag on empty space draws a box. | multi-select |
| **selection** | The selected blocks. Each counts with everything below and inside it. | |
| **selection bar** | The bar at the bottom of the workspace while blocks are selected: how many, and what can be done with them. | action bar, toolbar |
| **side panel** | The panel at the window's start edge, with a Blocks and a Tools tab, and Add at its foot. | drawer, sidebar |
| **Guide** | Help's short pages for people who make projects, with blocks to try. Plugins add its **help pages**. | manual, tutorial |
| **tray** | The strip that holds a chip for each minimized window. Pressing a chip brings its window back. | dock, taskbar |
| **minimize** | Put a tool window or the stage away into the tray without closing it, so its work stays. Code spells it `minimize`. | collapse, hide, roll up |
| **Home** | The screen of tiles that opens before the blocks. Plugins add tiles in the `home` space. | dashboard, landing |
| **cover** | Settings or a dialog like About, drawn over the window. Everything behind it is blocked until it closes. Tool windows are not covers. | modal, overlay |
| **address** | What the browser's address bar holds after `#` for a screen, like `#home` or `#project/<id>`. See [change-the-ui.md](change-the-ui.md#addresses). | route, URL |
| **intro** | What plays over the whole window the first time someone opens the app: a plugin's film in the `intro` space, or the base's still title. | splash, onboarding |
| **preset picker** | The "Who's making today?" screen after the intro, shown once: choosing a card picks the preset. | onboarding, wizard |
| **project menu** | The menu that opens from the project's title in the toolbar: its name, opening and saving, Examples, the plugins' items and Export. | file menu |
| **tool group** | A heading the tools list sorts tools under, like Make or Listen. A plugin lists them in `toolGroups`. | category, section |
| **dropdown** | A button that shows the current choice and opens a list to pick another: the Plugin API's `Dropdown`. | select, combobox |
| **tool recipe** | The one layout every tool window follows: an action bar with one main action, the work, and a status line. See [change-the-ui.md](change-the-ui.md#the-tool-recipe). | template, layout kit |
| **mix** | How loud each stack plays next to the others, and the whole song: what the Mixer tool sets. A stack's volume in the mix comes after its own volume blocks. Code calls it `mixVolume`. | balance, master (the **master volume** is a block's) |
| **groove** | How the whole song is played: its **swing** (off-beat notes come later) and its **human touch** (each note a tiny bit late, and a little louder or softer). The Groove tool sets it. It moves the sound only, never the blocks. | feel, shuffle, humanize |
| **level** | The bar in the Mixer that shows how loud a stack sounds now. | meter (a **meter** is 3/4) |
| **lesson** | One guided step of the Lessons tool's quest: a story, starter blocks, a goal that Check my work checks, and badges. | practice level, exercise |
| **badge** | A mark a learner earns in a lesson, for its goal or for a hidden discovery. Finishing an island's lessons earns its island badge. | achievement, trophy |
| **Explorer Journal** | The Lessons tool's book: a page for each finished lesson with the learner's memories, and their own note pages. Kept in this browser, never in the project. | diary, notebook |
| **moment** | What the microphone hears in 0.02 seconds of someone's voice: when, how loud, and its pitch. | sample |
| **dance stack** | A stack whose Start block waits for the music: `when a drum plays` or `when a note plays`. | listener, visualizer |
| **heard note** | A note Hum to blocks finds in the moments, with its start and end in seconds. Snapped to note values, the heard notes are the **tune** the tool shows. | detection, transcription |
| **part** | What one stack plays in the Play along tool, for a person to play: its pitches. The other stacks' sounds go with it. | track, voice |
| **song part** | In the Song timeline, an action that a Start's song plays, like a verse: one box, as wide as it lasts. The tool itself just says "part". | section, clip, region |
| **box** | One thing the Song timeline shows in a row: a song part, or other blocks that stand together. | block (a **block** is one piece in the editor), tile |
| **count-in** | One bar of clicks before a song in Play along starts or goes on, so the player feels the beat. | countdown |
| **Wait for me** | The way of playing in Play along where the song stands still at each note until its keys are pressed. | practice mode, step mode |

## Projects

| Word | Means | Don't say |
|---|---|---|
| **project** | One piece of work: blocks, stacks, settings, files. | document, sketch |
| **first blocks** | The small stack a new project starts with, so Play does something at once. | starter, template |
| **untouched project** | A new project nobody has changed yet: its last-changed time is still the time it was made. | clean project |
| **blank project** | A project with nothing the user made in it: no title, no files, and no stacks but an untouched project's first blocks. The app doesn't keep it. | empty project |
| **Recently deleted** | The list in My Projects and on Home where a deleted project waits 30 days before it is gone for good. A project that Replace took the place of waits there too when no plugin kept a copy. | trash, bin |
| **Replace** | Opening an example, a file or a Planet project in place of the open one, which keeps its id and its card in My Projects. | overwrite |
| **edit step** | One change to the project that can be undone. The only way it changes. | action, command |
| **plugin data** | Project-wide data one plugin owns, like logic's variables. | |
| **work** | What a person makes in a tool, like the cells marked in Phrase maker. It is kept in the project for the tool block that opened the tool. | state |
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
| **rehearsal** | Blocks run at once on a copy of a thread, only to measure them. Nothing is heard, drawn or kept. | dry run, simulation |
| **verse** | One set of words for a tune. A note with a print block for each verse sings the next one each time it comes again. | stanza, couplet |
| **voice** | In Sing-along, one running stack whose notes have words. | singer, part |
| **headless run** | A run with no screen and no waiting, for exports and tests. | |
| **heard part** | The stretch of run time a run is heard for: all of it from Play, less when it starts at a block (Play from here) or loops one (Loop this part). | range, region |
| **loop pass** | One time through the heard part, while a part loops. | round, iteration |
| **booking** | Something a block asks to happen at a run time, like a note or a line. | |
| **red block** | A block that failed: it turns red with a kind message. | |

## Server

| Word | Means | Don't say |
|---|---|---|
| **server** | The optional local program in `server/` that some plugins call, like for sharing projects. The app works without it. | backend, API |
| **server feature** | One part of the server with its own routes, like sharing projects. It is on when its lines in `server/.env` are filled in. | service, module |
| **server address** | Where the app finds the server, like `http://localhost:8787`. It is set when the app is built (`VITE_RBS_SERVER`). A plugin reads it with `api.server.address()`. | server URL |
| **public server** | A server that people on the internet can reach. It starts only with safe settings. | production |
| **container** | A closed box with its own files and network that a program runs in. The public server uses several, like the **door** callers come in by and the **exit** to the AI providers. | VM |
| **route** | One thing the server answers, by method and path, like `GET /health`. | endpoint |
| **connection** | The one line the app keeps open to the server (`GET /events`). It is `connected`, `connecting`, `lost`, or `off` when the app has no server. | socket, link, subscription |
| **ping** | The small message the server sends on the connection every 25 seconds, so the app knows it is still there. | heartbeat, keep-alive |
| **Planet** | The server feature for sharing projects: each project is a repo with its history. | gallery, community |
| **repo** | One project on Planet, with its save, picture and every saved version. Its name is the `repoName`. | folder, record |
| **account** | A username and a password for Planet. You need one to track, share or change a project, never to look. | profile, user |
| **maker** | The account a project on Planet belongs to, shown as "by" and its username. | author, creator |
| **playlist** | A list of shared projects on Planet, in an order its maker chose, with one link. | collection, album |
| **recovery code** | 24 random letters you get once, when you make an account. They give you a new password if you forget the old one. | backup key |
| **session** | Being signed in on one browser. It ends when you sign out, or after 30 days without use. | login |
| **owner key** | A secret that belongs to a project with no account. Whoever signs in with it in their browser claims the project, and the key stops working. | password, token |
| **version** | One saved state of a project on Planet, a commit with a short message. The window calls it a *saved moment*; **Save this moment** adds one. | revision |
| **tracked** | A project here linked to one of yours on Planet, so Save this moment adds a version to it. **Track my project** makes the link; **Replace** ends it. | synced |
| **share** | Show a tracked project to everyone on Planet. **Remove from Planet** ends that; **Delete for good** takes it off Planet with every version. | publish (the server's word) |
| **Time travel** | Planet's list of a project's versions, newest first, to go back to one, open it, or undo your changes since. | history panel |
| **draft** | A new project or version saved while offline. It waits in this browser and goes to Planet when the browser is back online. | queue item |
| **branch** | A second line of versions in a project, started from its newest one. | |
| **offer** | Changes from a remix sent back to the project it came from, for its maker to take or turn down: a pull request. | |
| **remix** | A copy of someone's project on Planet that is yours: a fork that says where it came from. | |
| **Ask** | The AI chat docked beside the blocks. It has four modes: the **Helper** (hints, and making or changing a project), the **Builder** (does what you say in the project and the app), the **Tune maker** and **Reflection** (a talk about what you made). It needs the server's `ai` feature. | assistant, chatbot |
| **QR code** | A link as a square picture that a phone's camera reads. | barcode |
| **room** | One project that several people edit together through the server, joined with its code. The window calls it a *Live room*. | session, channel |
| **member** | One person in a room, with a public id and a secret key. The window says *people*. | user, client |
| **host** | The member who chooses who may join, lets people in and removes them: whoever made the room, or the member here longest while they are gone. | owner, admin |
| **access** | Who may join a room: `open` (anyone with the link), `password`, or `ask` (the host lets each person in). | privacy, permission |
| **pass** | A member's secret for one room, which lets them back in without the password or asking. A member's *key* is for one visit; the pass outlives it. | token, session |
| **waiting** | Having asked to join an `ask` room, with no answer yet. People wait at the room's *door*. | pending, lobby |
| **place** | Where a member is in the workspace: their pointer and the blocks they selected. | cursor, presence |
| **room snapshot** | The whole project of a room as it was after one step, sent by a member, so a new member needs only the steps after it. | save point (that one is kept in the browser) |
| **AI provider** | The service or program on your computer that runs an AI model, like OpenAI or Ollama. The server calls it; the app never does. | AI backend, LLM API |
| **backup** | Another AI model, asked when the ones before it are busy, used up, down or slow. Meanwhile those **rest**. | fallback |
| **code guide** | The list of every block the code knows, as method, slots and mouths, that the `code` service gives an AI model so it writes only blocks the app has. | schema, API reference |
| **mentor** | The AI that talks with the learner in Ask's Reflection: a guide for the whole project, or one for its music or its code. | bot, assistant |

Planet's server keeps git's words. The window uses these instead:

| Server | Window |
|---|---|
| create | Track my project |
| commit, edit | Save this moment |
| commit history | Time travel |
| publish, toggle visibility | Share on Planet, Remove from Planet |
| fork | Remix |
| fork with history | Remix with its history, Duplicate |
| pull request | Offer my changes, changes offered to you |
| branch | branch |
