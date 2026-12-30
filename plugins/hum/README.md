# hum plugin

The Hum to blocks tool: hum, sing or whistle a tune, fix the notes the tool heard, and make them note blocks.

## The tool

- **Record** asks for the microphone, listens, and becomes **Stop**. While it listens, a light for each beat
  of the project's bar goes on in turn at the tempo, without a sound, as the microphone would hear one. The
  note heard now and the line the voice draws show below.
- A recording also ends when the program starts, the page is hidden, the microphone is unplugged, or after 3
  minutes. The notes heard until then stay, and the status line says why it ended. A closed tool or another
  project throws the recording away. Each way lets go of the microphone at once (`tools/recorder.ts`).
- The voice never leaves the browser. Only the notes are kept, never the sound. The tool says so.
- The notes show as boxes: the wider a box the longer the note, the higher the box the higher the note. The
  boxes are one Tab stop. Left, Right, Home and End pick a note, Up and Down move it by a semitone, with Shift
  by an octave, and Delete takes it out (`tools/tune-roll.tsx`).
- Below them, **Lower**, **Higher**, the length, **Split**, **Join with next** and **Delete** fix the picked note.
- The ⋯ menu moves the whole tune: an octave up or down, or by the smallest step into the project's key
  (`tune/fit-key.ts`). No note moves below C1, the lowest the pitch blocks play. **Clear** starts again.
- With no tune yet, **Record** is the only button. Then **Play** comes first, as in every tool, and **Record** after it.
- **Play** plays the tune at the tempo in the box. Changing the tempo changes only the speed.
- **Make blocks** writes a `music.note` with a `music.pitch` or a `music.rest` for each box, spelled for the
  project's key, in one edit step. A `music.set-tempo` comes first only when the tune's tempo is not the
  project's. While those blocks are still there, the button is **Update blocks**.
- The tune is kept in the project (`tune/saved-tune.ts`), so it comes back when the tool opens again.
  In a live room everyone shares it, and a change someone else makes to it throws away a recording that is running.

## How it hears notes

`listen/hear-notes.ts` turns moments (the time, level and pitch of each 0.02 seconds) into heard notes:

1. `voice-frames.ts` drops the pitch of moments much quieter than the voice, like a fan or someone else.
2. `stretches.ts` cuts the voice at breaths, gaps and short dips, so "da da" on one pitch is two notes.
3. `octave-slips.ts` moves short jumps to an overtone back to where the voice was.
4. `steady-offset.ts` finds how flat or sharp the singer is all the way.
5. `follow-pitch.ts` finds the line of notes that fits the voice best with the fewest changes, so a wobble or
   a slide makes no notes of its own.
6. `round-to-keys.ts` takes the singer's tuning off, following it as it sinks. A pitch right between two keys
   goes to the one in the scale most of the tune fits.

`tune/find-tempo.ts` finds the tempo the notes fit best. Within a tenth of the tool's tempo, the tune was hummed
along to the lights and keeps that tempo. `tune/snap-lengths.ts` puts each note's start on an eighth note, or on a
sixteenth around clearly short notes. A silence of a beat or more is a rest; a shorter one is a breath.

It hears one voice at a time, and no triplets. When each note is a quarter of a semitone or more off, some a
little high and some a little low, a few notes come out wrong and need fixing by hand.

## Needs

- `tools`: the `tools` service, to write the blocks.
- `music`: the blocks it writes, the project's tempo, meter and key, and the names of pitches.
- `sound`: `sound.singing` follows the voice, and `sound` plays the tune.

## Services it gives

None.

## Messages it sends

None.
