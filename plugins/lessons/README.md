# lessons plugin

Guided lessons on an island quest, "The Lost Melody Islands", and the Explorer Journal. It has
no blocks. It adds the Lessons tool (in the Learn tool group) and a Lessons tile on Home.

## How it works

**A lesson** has a story, a mission, hint cards, quest rewards and badges (`echo-lessons.ts`,
`sea-lessons.ts`). Its words live under `levels.<number>` in `text/`. Opening a lesson puts its
starter blocks (`starters/level-<number>.ts`) in place of the open project, the way **Replace** does (`open-lesson.ts`):
the old project is kept first, as a save point or in Recently deleted. If the workspace has blocks of the learner's own, it
asks first; an untouched new project is replaced without asking. If a plugin the blocks
come from is off, it says which and changes nothing.

**Check my work** reads the project and says whether the lesson's goal is met (`checks/`,
`check-work.ts`). The first badge of a lesson is its own, given when the goal is met. The others
are hidden discoveries: they are found as the learner builds, each time the project changes, and
Check my work gives them too once the lesson is done. Finishing every lesson of an island gives the
island's badge. After a lesson is done, the tool asks for one small memory for the journal;
writing is never required.

| Lesson | Island | Goal |
|---|---|---|
| 1, 2 | Echo Island | the actions called under start follow a song-map, with any names that keep its shape |
| 3 | Echo Island | a rhythm saved from Rhythm maker is called under start |
| 4 | Echo Island | two Phrase maker drum actions, looped by a repeat under start |
| 5 | Harmony Geometry Reef | a triangle, a square and a pentagon, under any start |
| 6 | Harmony Geometry Reef | rhythms in 2 and 3, an avatar and on every note do under start |
| 7 | Broadcast Bay | an arc in a loop, a broadcast named with +, a mod, and a listening action |
| 8 | Starlight Summit | Twinkle Twinkle's three phrases from Phrase maker, in the form A1 A2 B B A1 A2 |
| 9 | Pulse Lighthouse | a loop that plays two different drums |
| 10 | Singing Stones | two turtles that each play a note when clicked |

**The Explorer Journal** has a page for each finished lesson, with what it taught and the
learner's memories, and the learner's own note pages (`journal.ts`, `tools/journal-*.tsx`). Deleting a page or an entry asks
first. Words typed but not saved yet are kept as drafts (`drafts.ts`).

**Progress, the journal and its drafts** are kept in this browser through the tool's saved value (a user
setting), never in the project (`read-kept.ts` checks each field as it reads it back).

## Needs

Nothing. Each lesson's blocks come from `logic`, `music`, `drums`, `turtle` and, for some
lessons, `rhythm-maker`, `phrase-maker`, `ensemble`, `sensors` and `media`. The Studio preset has
them all.

## Services it gives

None.

## Messages it sends

None. It listens to the base's `program.changed` to find hidden badges as the learner builds.
