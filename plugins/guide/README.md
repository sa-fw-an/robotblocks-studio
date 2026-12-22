# guide plugin

The user guide: short pages on how to make projects, in Help › Guide. It is for people who make
projects, not for people who change the app. It has no blocks.

## The pages

In this order: your first project, blocks, music, drums, drawing, actions and boxes, tools, saving
and sharing, on a phone, keyboard and screen reader, and fixing problems.

- Each page is plain data (`helpPages` in `main.ts`), one file for each page with blocks and
  `window-pages.ts` for the pages with words only. The base draws them, with the search.
- The pictures are real blocks (`example`), drawn as the editor draws them, to drag out or tap.
- The words name each button and block by its text key, like `{window.play}`, so a page says what
  the app says, in every language. `apps/studio/tests/guide.test.ts` checks that every key has
  words, and that the blocks of each page run with no failed block.
- The words come with the app, so the pages open offline.

## Writing a page

- Write for a beginner: short sentences, one idea in each part.
- Try each step in the app before you write it down.
- When you change what a button or a block does, read the page that tells about it.

## Needs

None. With a plugin off, its page still shows. Its blocks are then left out, and a line says how to
get them.

## Services it gives

None.

## Messages it sends

None.
