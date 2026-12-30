# rooms plugin

Live room: several people edit one project at the same time, each on their own computer. One person makes a room and sends its link; everyone who opens it edits the same blocks. It needs the server's `rooms` feature (see [server/README.md](../../server/README.md)), and the window hides it until the server offers that.

## How it works

- **The tool** (`tools/room-view.tsx`, `tools/in-room.tsx`) asks for a name, then shows the room's link, who is here, and a button to the block each person selected or changed last. It opens from its toolbar button or the tools list. `room-state.ts` holds what it shows.
- **Making a room** (`room-actions.ts`) sends the open project and its pictures and sounds. **Joining** opens the room's project as a new one, so nothing of yours is replaced. Edits made while a room opens go to the others too. **Leaving**, or opening another project, keeps the project as it is; its later edits stay with you. Opening another one says that you left.
- **A link** ends in `?room=` and the room's code (`room-link.ts`). It turns the plugin on (`linkNames` in `plugin.ts`) and opens the tool, which asks for a name first.
- **Show QR code** opens the same link as a picture for a phone's camera. Who may join stays as the host chose.
- **Who can join** (`tools/access-choice.tsx`): anyone with the link, people with the password, or people the host lets in. The host is whoever made the room, or while they are gone the person here longest. Someone who asks waits at the room's door, one event stream (`door.ts`), until the host answers; the host hears it in a notification too, unless the tool shows it already (`tell-people.ts`). It stays until that person is answered or stops waiting. A notification also says who joined and who left. Two people of the same name get a number: "Ben (2)" (`tell-apart.ts`). The host can also change who can join and remove people (`host-actions.ts`).
- **The pass** is a member's secret for the room. It lets them back in after a reload without the password or asking, until the host removes them. A removal also ends the passes of people who are away just then, so they join again with the link. Someone removed can still come back with the link of an open room, or with the password: the host changes who can join, or sets a new password.
- **Where people are.** `place-sender.ts` sends your pointer and selected blocks at most every 120 ms, and only while somebody else is here and the page is visible. `api.sharing` draws the others, each in a colour of the theme (`draw-people.ts`). The server chooses the colour, so one person has the same one in everyone's app. You can hide the others; that choice stays on this computer.
- **Edits.** Each edit step goes to the server, which numbers it and sends it to everyone. Every app takes in the same steps in the same order, so all projects stay the same. Your own steps show at once; `api.sharing` puts them back on top of the steps that came first, and drops one that no longer fits, like a change to a block someone deleted. Then a notification says so.
- **The connection** (`room-connection.ts`) is one event stream for each room (`/events`) and one call at a time to send steps (`send-steps.ts`, `take-steps.ts`). When it is lost, your edits wait in the app and go out when it is back, also after a reload. When the room has moved on so far that the app must take the room's project again, your edits go back on top of it. A connection that stays lost gives one notification, and one more when it is back. A numbered step that doesn't fit is skipped, the same in every app. An app that misses a step joins again, and after three times it leaves, with the project and its edits kept.
- **Snapshots.** Every 200 steps the person who has been here longest sends the project as it is, so the server can forget older steps and joining stays quick.
- **Pictures and sounds** go to the server before the step that adds them, and come in before the step is shown (`room-files.ts`).
- **After a reload** the tab goes back to its room. Session storage, which each tab has for itself, holds its key and pass, the project after the newest numbered step, and the edits that still wait (`remembered.ts`). It is written at every edit, and the project is shared again at once, with the server there or not, so no edit is missed. It is forgotten when you leave, or the room or its pass ends; the project then stays as it is, with your edits. So it does when session storage is full, or when the project got other edits since, like in another tab. A copied tab starts with the same storage, so `seat-lock.ts` holds the place with a browser lock, and the copy stays out.
- **Undo** takes back only your own steps. When someone has changed the same thing since, it can't, and a notification says so.
- **Not shared:** Play and Stop, the stage, where your workspace is scrolled to, and a new title after the room was made.

The way steps are sent and put in order is adapted from ProseMirror; see [NOTICE.md](../../NOTICE.md).

## Needs

- `server-check`: to find the server and call it.
- `qr-code`: to show the room's link as a QR code.

## Services it gives

None.

## Messages it sends

None.
