# Ask check

Asks the AI 100 real things through a running server, in the real app with no screen, and scores what
happened to the project. Run it before and after you change a prompt or the model, and compare.

It needs an AI key and the internet, so it is never part of `pnpm check`, `pnpm test` or CI.

## Run it

1. Start a server with the AI on ([server/ai/README.md](../../../server/ai/README.md)). Its limits are for
   people, so raise them, and leave out the backup models, or the score mixes models:

   ```sh
   AI_PER_MINUTE=60 AI_PER_CALLER_DAILY=1000 \
     AI_BACKUP_BASE_URL= AI_BACKUP_MODEL= AI_BACKUP_2_MODEL= AI_BACKUP_3_MODEL= pnpm server
   ```

   Values set here win over `server/.env`.

2. Ask everything, or only the asks whose group or words hold some text:

   ```sh
   pnpm --filter @rbs/studio ask-check
   pnpm --filter @rbs/studio ask-check "pictures"
   ```

   `--asks my-asks.ts` runs another file that exports `ASK_GROUPS`, with its answers kept beside it. It imports
   checks like `/ask-check/checks/music-checks.ts`. Asks nobody has seen show if a change helps in general, or
   only on these 100.

   For a server at another address, set `VITE_RBS_SERVER`, like `VITE_RBS_SERVER=http://127.0.0.1:8797`.

A whole run takes about 20 minutes on a free plan and 110 to 130 calls. That counts in your provider's daily limit.
Models don't answer the same way twice, so a change of a few asks may be chance: run it again.

## Read the score

- **right**: every check of the ask passed. **wrong**: each check that didn't says why.
- **not asked**: the model was busy, refused the ask or was down, so it says nothing about the answer. After three
  in a row, or when the day's asks are used up, the run stops.
- The seconds are the time the server took, with every try.

The last line names the file that keeps every answer: the words, the program, what the app did and the
project before and after. Read some, right ones too: a check can be wrong. After you change a check, judge
the same answers again without asking:

```sh
pnpm --filter @rbs/studio ask-check --again
```

## Where things are

| Path | What |
|---|---|
| `asks/` | The asks as data: what someone types, the project that is open, and what must be true after. |
| `checks/` | Each check looks at one thing, like the tempo heard or the corners of a shape, and says what is wrong. |
| `play-project.ts` | Plays a project with no screen and keeps its notes, drums, shapes and prints. |
| `ask-studio.ts`, `open-studio.ts` | The app with every plugin and no window, asked as Ask asks. |

## Add an ask

Write it as a tutor or student would type it. Check what is heard, drawn or changed, not the AI's
words, and not one way to do it when there are others: `either` takes more than one. A new check needs a
right answer it takes, one that does it another way, and a wrong one it turns down, in
`apps/studio/tests/ask-check*.test.ts`.
