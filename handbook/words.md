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
| **template** | A palette entry that drops in a small ready-made stack. Its blocks come from its own plugin, its needs or its optional needs; while one of them is off, the palette hides the template. | macro |
| **project template** | A palette entry a plugin makes from the open project, like `do jump` for the action jump. | |
| **hide blocks** | Put every block out of sight, to perform or look at the drawing. The project stays the same. Show blocks brings them back. | collapse |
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
| **rail** | The thin column that takes the side panel's place while it is hidden: a button that shows the panel again, one for each palette, with its icon on a tile in its colour, grouped by plugin, then Tools and Add. A palette and Tools open the side panel at their part. | sidebar, nav |
| **Add menu** | The menu Add opens, at the foot of the side panel, or of the rail while the panel is hidden: More blocks, More tools, then what plugins add to the project, like a picture. More blocks and More tools show the plugins that are off in the side panel. On a phone, Add is at the foot of the Tools tab. | add panel |
| **tools list** | Every tool the plugins add, in its tool group. The side panel's Tools tab shows it; on a phone it is the bottom bar's Tools tab. | tools menu |
| **select mode** | On after Select blocks is pressed: a tap selects a block instead of running it, and a drag on empty space draws a box. Done or Escape leaves it. | multi-select |
| **selection** | The selected blocks. Each counts with everything below and inside it. | |
| **selection bar** | The bar at the bottom of the workspace while blocks are selected: how many, then Duplicate, Copy, Cut, Delete and Clear selection. In select mode with nothing selected it says how to select. | action bar, toolbar |
| **side panel** | The panel at the window's start edge, with a Blocks and a Tools tab, and Add at its foot. While it is hidden, the rail takes its place. | drawer, sidebar |
| **Guide** | Help's short pages for people who make projects, with blocks to try. Plugins add its **help pages**. | manual, tutorial |
| **tray** | The strip that holds a chip for each minimized window. Pressing a chip brings its window back. | dock, taskbar |
| **minimize** | Put a window away into the tray without closing it, so its work stays. Tool windows and the stage minimize; a phone has no tray. Code spells it `minimize`. | collapse, hide, roll up |
| **Home** | The screen of tiles shown first, before a tool or the blocks fill the window. Plugins add tiles in the `home` space. | dashboard, landing |
| **cover** | Settings or a dialog like About, drawn over the window. Everything behind it is blocked until it closes. Tool windows are not covers. | modal, overlay |
| **address** | What the browser's address bar holds after `#`, for each screen: `#home`, `#examples` and `#project/<id>`, so Back, Forward, reload and bookmarks work. A plugin's full page may have its own, like `#planet`. Settings, dialogs and tool windows have none. See [change-the-ui.md](change-the-ui.md#addresses). | route, URL |
| **intro** | What plays over the whole window the first time someone opens the app: a plugin's film in the `intro` space, or the base's still title. It ends with a fade into the next screen. | splash, onboarding |
| **preset picker** | The "Who's making today?" screen after the intro, shown once: choosing a card picks the preset. Settings can change it later, under Blocks and tools › "What you make". Save as preset and Open preset sit under it. | onboarding, wizard |
| **project menu** | The menu that opens from the project's title in the toolbar: its name, then Download a file, Download a copy (only where the browser has file pickers), Open, New, Examples, the plugins' items like Save points, and Export. It is the one home of these; Settings holds only settings. | file menu |
| **tool group** | A heading the tools list sorts tools under, like Make or Listen. A plugin lists them in `toolGroups`. | category, section |
| **dropdown** | A button that shows the current choice and opens a list to pick another. Every one in the app is the plugin API's `Dropdown`. | select, combobox |
| **tool recipe** | The one layout every tool window follows: an action bar with one main action, the work, and a status line. See [change-the-ui.md](change-the-ui.md#the-tool-recipe). | template, layout kit |
| **lesson** | One guided step of the Lessons tool's quest: a story, starter blocks, a goal that Check my work checks, and badges. | practice level, exercise |
| **badge** | A mark a learner earns in a lesson: the lesson's own when its goal is met, or a hidden discovery. Finishing an island's lessons earns its island badge. | achievement, trophy |
| **Explorer Journal** | The Lessons tool's book: a page for each finished lesson with the learner's memories, and their own note pages. Kept in this browser, never in the project. | diary, notebook |
| **part** | What one stack plays in the Play along tool, for a person to play: its pitches. The other stacks' sounds go with it. | track, voice |
| **count-in** | One bar of clicks before a song in Play along starts or goes on, so the player feels the beat. | countdown |
| **Wait for me** | The way of playing in Play along where the song stands still at each note until its keys are pressed. | practice mode, step mode |

## Projects

| Word | Means | Don't say |
|---|---|---|
| **project** | One piece of work: blocks, stacks, settings, files. | document, sketch |
| **first blocks** | The small stack a new project starts with, so Play does something at once. They suit the preset and use only plugins that are on. | starter, template |
| **untouched project** | A new project nobody has changed yet: its last-changed time is still the time it was made. | clean project |
| **blank project** | A project with nothing the user made in it: no title, no files, and no stacks but an untouched project's first blocks. New turns a blank project into the new one instead of making another, opening a stored project deletes it, and Home shows no Continue or card for it. | empty project |
| **Recently deleted** | The list in My Projects and on Home where a deleted project waits 30 days, with everything in it, before it is gone for good. | trash, bin |
| **Replace** | Opening an example, a file or a Planet project in place of the open one. It goes into the open project, which keeps its id and its one card in My Projects; a save point keeps the old blocks first. Only New project (and Duplicate) adds a card. | overwrite |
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
| **headless run** | A run with no screen and no waiting, for exports and tests. | |
| **booking** | Something a block asks to happen at a run time, like a note or a line. | |
| **red block** | A block that failed: it turns red with a kind message. | |

## Server

| Word | Means | Don't say |
|---|---|---|
| **server** | The optional local program in `server/` that some plugins call, like for sharing projects. The app works without it. | backend, API |
| **server feature** | One part of the server with its own routes, like sharing projects. It is on when its lines in `server/.env` are filled in. | service, module |
| **server address** | Where the app finds the server, like `http://localhost:8787`. It is set when the app is built (`VITE_RBS_SERVER`). A plugin reads it with `api.server.address()`. | server URL |
| **public server** | A server that people on the internet can reach. It starts only with safe settings. | production |
| **container** | A closed box with its own files and network that a program runs in. The public server has three: the **door** callers come in by, the server, and the **exit** to the AI providers. | VM |
| **route** | One thing the server answers, by method and path, like `GET /health`. | endpoint |
| **connection** | The one line the app keeps open to the server (`GET /events`). The server says hello with its features when it opens, and pings every 25 seconds. It is `connected`, `connecting`, `lost`, or `off` when the app has no server. | socket, link, subscription |
| **ping** | The small message the server sends on the connection every 25 seconds, so the app knows it is still there. | heartbeat, keep-alive |
| **Planet** | The server feature for sharing projects: each project is a repo with its history. Track, save moments, travel back, share, find, like and remix. | gallery, community |
| **repo** | One project on Planet, with its save, picture and every saved version. Its name is the `repoName`. | folder, record |
| **account** | A username and a password for Planet. You need one to track, share or change a project, never to look. It has no email and no real name. | profile, user |
| **maker** | The account a project on Planet belongs to, shown as "by" and its username. The maker's page lists what they shared. | author, creator |
| **recovery code** | 24 random letters you get once, when you make an account. It gives you a new password if you forget the old one. | backup key |
| **session** | Being signed in on one browser. It ends when you sign out, or after 30 days without use. The browser keeps its token. | login |
| **owner key** | The secret a project got before accounts. Whoever signs in with it in their browser claims the project, and the key stops working. | password, token |
| **version** | One saved state of a project on Planet, a commit with a short message. The window calls it a *saved moment*; **Save this moment** adds one. | revision |
| **tracked** | A project here linked to one of yours on Planet, so Save this moment adds a version to it. **Replace** ends it. **Track my project** makes the repo, hidden until you share it. | synced |
| **share** | Show a tracked project to everyone on Planet, with its title, tags and picture. **Remove from Planet** ends that: only its maker can open it, even by its link. **Delete for good** takes it off Planet with every version. | publish (the server's word) |
| **Time travel** | Planet's list of a project's versions, newest first, to go back to one, open it, or undo your changes since. | history panel |
| **draft** | A new project or version saved while offline. It waits in this browser and goes to Planet when the browser is back online. | queue item |
| **branch** | A second line of versions in a project, started from its newest one. | |
| **offer** | Changes from a remix sent back to the project it came from, for its maker to take or turn down: a pull request. | |
| **remix** | A copy of someone's project on Planet that is yours: a fork that says where it came from. | |
| **Ask** | The AI chat docked beside the blocks, opened with Ask AI in the toolbar. It has four modes: the **Helper** (hints, and making or changing a project), the **Builder** (does what you say in the project and the app at once), the **Tune maker** and **Reflection** (a talk about what you made). It needs the server's `ai` feature. | assistant, chatbot |
| **room** | One project that several people edit together through the server. The window calls it a *Live room*. It lives in the server's memory only, and people join it with its code. | session, channel |
| **member** | One person in a room, with a public id and a secret key. The window says *people*. | user, client |
| **host** | The member who chooses who may join, lets people in and removes them: whoever made the room, or the member here longest while they are gone. | owner, admin |
| **access** | Who may join a room: `open` (anyone with the link), `password`, or `ask` (the host lets each person in). | privacy, permission |
| **pass** | A member's secret for one room, which lets them back in without the password or asking. A member's *key* is for one visit; the pass outlives it. | token, session |
| **waiting** | Having asked to join an `ask` room, with no answer yet. People wait at the room's *door*. | pending, lobby |
| **place** | Where a member is in the workspace: their pointer and the blocks they selected. | cursor, presence |
| **room snapshot** | The whole project of a room as it was after one step, sent by a member, so a new member needs only the steps after it. | save point (that one is kept in the browser) |
| **AI provider** | The service or program on your computer that runs an AI model, like OpenAI or Ollama. The server calls it; the app never does. | AI backend, LLM API |
| **backup** | The second AI model, asked when the first is busy, used up, down or slow. Meanwhile the first one **rests**. | fallback |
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
