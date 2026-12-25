# sing-along plugin

Shows the words of the open project in large letters, a few lines at a time, and lights each
syllable as it is heard. It can fill the whole screen for a class to read from the back of the room.

## The tool

- **Sing-along** (`sing-along.words`) opens from the tools list. It has no block, as it only reads the project.
- **Sing along** counts 3, 2, 1 and then presses the app's own Play. The words follow any other
  Play, Pause, Step, Slow and Stop just the same.
- One voice shows three lines: the one just sung, the one to sing now and the next. More voices
  show two lines each, three voices at most: the ones that sing next. **Whose words** picks one.
- Voices that sing the same words together show once. A muted stack keeps its words, so people can
  sing its part.
- In a silence of 3 seconds or more, a small line counts down to the next word.
- **Full screen** uses the browser's own. If the browser refuses, the words fill the page instead
  and the tool says so. Escape or **Leave full screen** goes back; the song plays on.
- With no words in the project, it explains how to add them in two steps, and **Add an example song**
  adds one in one edit step. Its words and tune were written for this plugin.

## How it works

- **What a word is** is the score's rule, asked through its service (`score/lyrics.ts`): a print
  block with typed text, inside a note. A value plugged into the print block is not sung, so it is not shown.
- **The words to come** are read by playing the project with no sound (`notes-ahead.ts`), after each
  edit. It is played with up to seven seeds, and only what they all sing is shown ahead: after a choice by
  chance, the words show as they are sung. A song is read up to about half an hour ahead, so
  `forever` ends too.
- **The light** comes from the live run only, never from the times read ahead (`sung-run.ts`).
  `api.time.bookVisual` shows it when the note reaches the speakers, so it can't drift. When a run
  is late, the notes still to come move with it (`follow-notes.ts`).
- **Verses** (`verse-turns.ts`): the print blocks of one note are its verses, first to last. Each
  time a part comes again, its next verse is sung, and after the last verse the first. A part comes
  again when a block plays a second time, or when four notes in a row have the same words as
  before, as in a song from a file, which writes its repeats out. Two or more notes in a row with
  one verse are a chorus, sung every time. **Verse** fixes one verse instead.
- **Lines** (`song-lines.ts`) end at a rest, at the end of a sentence or at a bar line, and never
  inside a word. Words in scripts with no spaces, like Japanese and Thai, are joined with none.
- **Size**: the letters are as large as the widest line allows (`sing-along.css`), and a word too
  long for its row makes them smaller (`use-shrink-to-fit.ts`).
- **Screen readers** get each voice's words as plain lines that don't change as the song plays. The
  large words are hidden from them, and the status line changes only a few times in a song.

## Needs

- `tools`: the tools list, and adding the example song.
- `music`: the notes, and the blocks of the example song.
- `logic`: the print blocks that hold the words.
- `score`: which words are sung on each note.

## Services it gives

None.

## Messages it sends

None.
