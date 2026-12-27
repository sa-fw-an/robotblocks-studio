// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import {
  boxCalled,
  boxNames,
  letGo,
  part,
  pressButton,
  settle,
  showTimeline,
  startDrag,
  statusWords,
  threeParts,
  wholeBar,
} from './show-timeline';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const NOTE = { name: 'music.note', slots: { value: { top: 1, bottom: 1 } } };

test('each part is a box with its name and its bars', async () => {
  await showTimeline(threeParts());

  expect(boxNames()).toEqual(['intro, bar 1', 'verse, bar 2', 'chorus, bar 3']);
});

test('dragging a box to another place moves its block, and undo puts it back', async () => {
  const { playedParts } = await showTimeline(threeParts());

  startDrag(/chorus/, -2.3);
  letGo();

  expect(playedParts()).toEqual(['chorus', 'intro', 'verse']);
  expect(statusWords()).toBe('“chorus” now plays before “intro”.');
  pressButton('Undo');
  expect(playedParts()).toEqual(['intro', 'verse', 'chorus']);
});

test('Escape ends a drag without a change, and nothing else hears it', async () => {
  const { playedParts } = await showTimeline(threeParts());
  const heard = vi.fn();
  document.addEventListener('keydown', heard);

  startDrag(/chorus/, -2.3);
  fireEvent.keyDown(document.body, { key: 'Escape' });
  letGo();
  document.removeEventListener('keydown', heard);

  expect(playedParts()).toEqual(['intro', 'verse', 'chorus']);
  expect(heard).not.toHaveBeenCalled();
});

test('a press that hardly moves chooses the box and moves nothing', async () => {
  const { playedParts } = await showTimeline(threeParts());

  startDrag(/verse/, 0.02);
  expect(boxCalled(/verse/).style.transform).toBe('');
  letGo();
  fireEvent.click(boxCalled(/verse/));

  expect(playedParts()).toEqual(['intro', 'verse', 'chorus']);
  expect(screen.getByRole('heading', { name: 'verse' })).toBeTruthy();
});

test('a second finger does not end the drag of the first', async () => {
  const { playedParts } = await showTimeline(threeParts());

  startDrag(/chorus/, -2.3);
  fireEvent.pointerUp(window, { pointerId: 2 });

  expect(playedParts()).toEqual(['intro', 'verse', 'chorus']);
});

test('a box someone else removes during its drag is not put back', async () => {
  const { base, playedParts, otherEdits } = await showTimeline(threeParts());

  startDrag(/chorus/, -2.3);
  const block = base.program.read().blocks.d3 ?? part('');
  await otherEdits([
    { kind: 'setLink', parent: 'd2', place: { kind: 'next' }, before: 'd3' },
    { kind: 'removeBlock', id: 'd3', block },
  ]);
  letGo();

  expect(playedParts()).toEqual(['intro', 'verse']);
});

test('a part someone else adds during a drag stays, and the box still lands before its neighbour', async () => {
  const { playedParts, otherEdits } = await showTimeline(threeParts());

  startDrag(/chorus/, -1.2);
  await otherEdits([
    { kind: 'addBlock', id: 'd0', block: part('verse', 'd1') },
    {
      kind: 'setLink',
      parent: 's1',
      place: { kind: 'mouth', mouth: 'do' },
      before: 'd1',
      after: 'd0',
    },
  ]);
  letGo();

  expect(playedParts().toSorted()).toEqual(['chorus', 'intro', 'verse', 'verse']);
});

test('a box let go at the very moment someone removes its new neighbour moves nothing and says why', async () => {
  const { base, playedParts } = await showTimeline(threeParts());
  startDrag(/chorus/, -2.3);

  const block = base.program.read().blocks.d1 ?? part('');
  // The tool hears of the change only after the box is let go.
  act(() => {
    base.program.apply({
      ...{ label: 'other', source: 'user', focus: [] },
      changes: [
        {
          ...{ kind: 'setLink', parent: 's1', place: { kind: 'mouth', mouth: 'do' } },
          ...{ before: 'd1', after: 'd2' },
        },
        { kind: 'removeBlock', id: 'd1', block },
      ],
    });
    letGo();
  });

  expect(playedParts()).toEqual(['verse', 'chorus']);
  expect(statusWords()).toContain('The song changed');
});

test('arrow keys choose a box, Shift moves it, and Delete removes it, with the focus on the box', async () => {
  const { playedParts } = await showTimeline(threeParts());
  act(() => {
    boxCalled(/intro/).focus();
  });

  fireEvent.keyDown(document.activeElement ?? document.body, { key: 'ArrowRight' });
  expect(document.activeElement).toBe(boxCalled(/verse/));

  fireEvent.keyDown(boxCalled(/verse/), { key: 'ArrowRight', shiftKey: true });
  expect(playedParts()).toEqual(['intro', 'chorus', 'verse']);
  expect(document.activeElement).toBe(boxCalled(/verse/));

  fireEvent.keyDown(boxCalled(/verse/), { key: 'Delete' });
  expect(playedParts()).toEqual(['intro', 'chorus']);
  expect(document.activeElement).toBe(boxCalled(/chorus/));
});

test('Shift with an arrow at the end of the row moves nothing and says why', async () => {
  const { playedParts } = await showTimeline(threeParts());

  fireEvent.click(boxCalled(/chorus/));
  fireEvent.keyDown(boxCalled(/chorus/), { key: 'ArrowRight', shiftKey: true });

  expect(playedParts()).toEqual(['intro', 'verse', 'chorus']);
  expect(statusWords()).toBe('“chorus” is already the last.');
});

test('playing a part more times puts it in a repeat, and once again takes the repeat away', async () => {
  const { base } = await showTimeline(threeParts());
  fireEvent.click(boxCalled(/verse/));

  pressButton('Play one time more');
  await settle();
  pressButton('Play one time more');
  await settle();
  expect(boxNames()).toEqual(['intro, bar 1', 'verse, 3 times, bars 2 to 4', 'chorus, bar 5']);

  pressButton('Play one time less');
  pressButton('Play one time less');
  await settle();
  expect(boxNames()).toEqual(['intro, bar 1', 'verse, bar 2', 'chorus, bar 3']);
  expect(Object.values(base.program.read().blocks).map(({ name }) => name)).not.toContain(
    'logic.repeat',
  );
});

test('a part plays from its place in the song or loops, and the tool says when it cannot', async () => {
  const { playFrom } = await showTimeline(threeParts());
  fireEvent.click(boxCalled(/verse/));

  pressButton('Play from here');
  expect(playFrom).toHaveBeenLastCalledWith('d2', {});
  playFrom.mockResolvedValue(false);
  pressButton('Loop');
  await settle();

  expect(playFrom).toHaveBeenLastCalledWith('d2', { isLooping: true });
  expect(statusWords()).toMatch(/Play never gets to it/);
});

test('a copied part plays the same action, right after the first', async () => {
  const { playedParts } = await showTimeline(threeParts());
  fireEvent.click(boxCalled(/intro/));

  pressButton('Copy');

  expect(playedParts()).toEqual(['intro', 'intro', 'verse', 'chorus']);
});

test('a new name goes to every block that names the part, in one edit step', async () => {
  const { base, playedParts } = await showTimeline({
    ...threeParts(),
    d3: part('Verse'),
  });
  fireEvent.click(boxCalled('verse, bar 2'));

  pressButton('Rename');
  fireEvent.change(screen.getByRole('textbox', { name: 'New name' }), {
    target: { value: 'solo' },
  });
  fireEvent.click(screen.getAllByRole('button', { name: 'Rename' }).at(-1) ?? document.body);

  expect(playedParts()).toEqual(['intro', 'solo', 'solo']);
  expect(base.program.read().blocks.a2?.slots?.name).toBe('solo');
  act(() => {
    base.program.undo();
  });
  expect(playedParts()).toEqual(['intro', 'verse', 'Verse']);
});

test('a name another part has is refused', async () => {
  const { playedParts } = await showTimeline(threeParts());
  fireEvent.click(boxCalled(/verse/));

  pressButton('Rename');
  fireEvent.change(screen.getByRole('textbox', { name: 'New name' }), {
    target: { value: 'Intro' },
  });
  fireEvent.click(screen.getAllByRole('button', { name: 'Rename' }).at(-1) ?? document.body);

  expect(screen.getByRole('alert').textContent).toContain('Another part has this name');
  expect(playedParts()).toEqual(['intro', 'verse', 'chorus']);
});

test('a new part has a note in it and goes after the chosen box', async () => {
  const { base, playedParts } = await showTimeline(threeParts());
  fireEvent.click(boxCalled(/intro/));

  pressButton('Add');
  await settle();

  expect(playedParts()).toEqual(['intro', 'part 1', 'verse', 'chorus']);
  const names = Object.values(base.program.read().blocks).map(({ name }) => name);
  expect(names.filter((name) => name === 'music.note')).toHaveLength(4);
});

test('Show its blocks shows the action of a part', async () => {
  const { shown, close } = await showTimeline(threeParts());
  fireEvent.click(boxCalled(/verse/));

  pressButton('Show its blocks');

  expect(shown).toEqual(['a2']);
  expect(close).not.toHaveBeenCalled();
});

test('without a Start, one button makes one that plays a first part', async () => {
  await showTimeline(wholeBar('a1', 'verse'));

  pressButton('Start a song');
  await settle();

  expect(boxNames()).toEqual(['part 1, bar 1']);
});

test('a Start without blocks gets a first part from one button', async () => {
  await showTimeline({ s1: { name: 'logic.start' } });

  pressButton('Add a first part');
  await settle();

  expect(boxNames()).toEqual(['part 1, bar 1']);
});

test('one pile of notes becomes a part from one button', async () => {
  const { base, playedParts } = await showTimeline({
    s1: { name: 'logic.start', inside: { do: 'n1' } },
    n1: { ...NOTE, inside: { do: 'p1' }, next: 'n2' },
    p1: { name: 'music.pitch' },
    n2: { ...NOTE, inside: { do: 'p2' } },
    p2: { name: 'music.pitch' },
  });
  expect(boxNames()).toEqual(['Other blocks, bars 1 to 2']);

  pressButton('Make this a part');
  await settle();

  expect(playedParts()).toEqual(['part 1']);
  expect(boxNames()).toEqual(['part 1, bars 1 to 2']);
  expect(base.program.read().stacks).toHaveLength(2);
});

test('while the song plays, its blocks are not made a part, and it is read again only after it ends', async () => {
  const { base, api, playedParts } = await showTimeline({
    s1: { name: 'logic.start', inside: { do: 'n1' } },
    n1: { ...NOTE, inside: { do: 'p1' }, next: 'd1' },
    p1: { name: 'music.pitch' },
    d1: part('verse'),
    ...wholeBar('a1', 'verse'),
  });
  await act(async () => {
    await base.engine.play(1);
  });
  const readAgain = vi.spyOn(api.engine, 'renderHeadless');

  fireEvent.click(boxCalled(/Other blocks/));
  pressButton('Make this a part');
  expect(playedParts()).toEqual(['music.note', 'verse']);
  expect(statusWords()).toContain('Press Stop first');

  fireEvent.click(boxCalled(/verse/));
  pressButton('Copy');
  await settle();
  expect(readAgain).not.toHaveBeenCalled();

  await act(async () => {
    base.engine.stop();
    await Promise.resolve();
  });
  await settle();
  expect(readAgain).toHaveBeenCalledTimes(1);
  expect(boxNames()).toHaveLength(3);
});

test('many quick edits read the song once', async () => {
  const { api } = await showTimeline(threeParts());
  const readAgain = vi.spyOn(api.engine, 'renderHeadless');
  fireEvent.click(boxCalled(/verse/));

  for (let press = 0; press < 5; press += 1) {
    pressButton('Play one time more');
    await settle(100);
  }
  await settle();

  expect(readAgain).toHaveBeenCalledTimes(1);
});

test('on a phone the tool closes to show the blocks it covers', async () => {
  const { shown, close } = await showTimeline(threeParts());
  document.body.setAttribute('aria-modal', 'true');
  fireEvent.click(boxCalled(/verse/));

  pressButton('Show its blocks');
  document.body.removeAttribute('aria-modal');

  expect(shown).toEqual(['a2']);
  expect(close).toHaveBeenCalledOnce();
});

test('an undo from outside the tool ends its status line, and the part stays chosen as wide as it lasts', async () => {
  const { base } = await showTimeline(threeParts());
  fireEvent.click(boxCalled(/verse/));
  pressButton('Play one time more');
  await settle();
  expect(statusWords()).toBe('“verse” now plays 2 times.');

  act(() => {
    base.program.undo();
  });
  // Before the song is read again.
  await settle(50);

  expect(statusWords()).not.toContain('2 times');
  expect(boxCalled('verse, bar 2').getAttribute('aria-selected')).toBe('true');
});

test('the keyboard focus is never lost as the tool changes under it', async () => {
  const { base } = await showTimeline({ s1: { name: 'logic.start' } });
  const focusOn = (name: string) => {
    screen.getByRole('button', { name }).focus();
  };

  focusOn('Add a first part');
  pressButton('Add a first part');
  await settle();
  expect(document.activeElement).toBe(boxCalled('part 1, bar 1'));

  focusOn('Play one time more');
  pressButton('Play one time more');
  focusOn('Play one time less');
  pressButton('Play one time less');
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Play one time more' }));

  boxCalled(/part 1/).focus();
  fireEvent.keyDown(boxCalled(/part 1/), { key: 'Delete' });
  await settle();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add a first part' }));
  expect(base.program.read().blocks.s1?.inside).toBeUndefined();
});

test('Delete on a row without boxes does nothing and says nothing wrong', async () => {
  await showTimeline({ ...threeParts(), s2: { name: 'logic.start' } });
  const empty = boxCalled('Nothing here yet');
  fireEvent.click(empty);
  const before = statusWords();

  fireEvent.keyDown(empty, { key: 'Delete' });

  expect(statusWords()).toBe(before);
});

test('a part the tool adds has no input, as a do block from the palette', async () => {
  const { base } = await showTimeline(threeParts());

  pressButton('Add');

  const added = Object.values(base.program.read().blocks).find(
    ({ name, slots }) => name === 'logic.do' && slots?.name === 'part 1',
  );
  expect(added?.slots?.inputs).toEqual([]);
});

test('Undo is off while there is nothing to take back', async () => {
  await showTimeline(threeParts());
  const undo = screen.getByRole<HTMLButtonElement>('button', { name: 'Undo' });
  expect(undo.disabled).toBe(true);

  pressButton('Add');

  expect(undo.disabled).toBe(false);
});

test('a wait copied while the song plays is a box of its own at once', async () => {
  const { base } = await showTimeline({
    ...threeParts(),
    d1: part('intro', 'w1'),
    w1: { name: 'logic.wait', slots: { seconds: 2 }, next: 'd2' },
  });
  await act(async () => {
    await base.engine.play(1);
  });

  fireEvent.click(boxCalled(/Other blocks/));
  pressButton('Copy');

  expect(screen.getByRole('region', { name: 'The chosen box' }).textContent).toContain(
    'Other blocks',
  );
});
