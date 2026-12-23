// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import type { ShownPerson, WorkspacePlace } from '@rbs/plugin-api';
import { afterEach, expect, test, vi } from 'vitest';
import { makeToyProject } from './editor-test-base';
import { findBlock, mountEditor } from './editor-mount';
import type { MountedEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const project = makeToyProject(
  {
    a1: { name: 'toy.step', slots: { far: 0 }, next: 'a2' },
    a2: { name: 'toy.say' },
    b1: { name: 'toy.repeat' },
  },
  [
    { top: 'a1', x: 10, y: 20 },
    { top: 'b1', x: 300, y: 0 },
  ],
);

function showPeople({ editor }: MountedEditor, people: ShownPerson[]): void {
  act(() => {
    editor.people.showPeople(people);
  });
}

function ben(place: WorkspacePlace): ShownPerson {
  return { id: 'm2', name: 'Ben', color: 3, place };
}

function findPointer(): HTMLElement | null {
  return document.querySelector<HTMLElement>('.rbs-person-pointer');
}

test("another person's pointer shows at their place in their colour, with their name", async () => {
  showPeople(await mountEditor(project), [ben({ x: 50, y: 60, blocks: [] })]);

  expect(findPointer()?.style.transform).toBe('translate(50px, 60px)');
  expect(findPointer()?.style.color).toBe('var(--ui-person-3)');
  expect(findPointer()?.textContent).toBe('Ben');
});

test('a pointer that is still for 5 seconds fades, and shows again when it moves', async () => {
  const mounted = await mountEditor(project);
  vi.useFakeTimers();
  showPeople(mounted, [ben({ x: 50, y: 60, blocks: [] })]);
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(findPointer()?.dataset.still).toBe('true');

  showPeople(mounted, [ben({ x: 51, y: 60, blocks: [] })]);
  expect(findPointer()?.dataset.still).toBeUndefined();
});

test('the blocks they selected have a ring, and the name sits on the selected one', async () => {
  showPeople(await mountEditor(project), [ben({ x: 0, y: 0, blocks: ['a1', 'gone'] })]);

  // A selected block covers the ones under it, as in your own selection.
  expect(document.querySelectorAll('.rbs-person-rings path')).toHaveLength(2);
  expect(document.querySelectorAll('.rbs-person-tags')).toHaveLength(1);
});

test('the name shows once while the pointer is on the selected block, and stays there after it fades', async () => {
  const mounted = await mountEditor(project);
  vi.useFakeTimers();
  const listTags = () => document.querySelectorAll('.rbs-person-tags .rbs-person-name');
  showPeople(mounted, [ben({ x: 305, y: 5, blocks: ['b1'] })]);
  expect(listTags()).toHaveLength(0);

  showPeople(mounted, [ben({ x: 100, y: 200, blocks: ['b1'] })]);
  expect(listTags()).toHaveLength(1);

  showPeople(mounted, [ben({ x: 305, y: 5, blocks: ['b1'] })]);
  act(() => {
    vi.advanceTimersByTime(5000);
  });
  expect(listTags()).toHaveLength(1);
});

test('a person with no place is not drawn', async () => {
  showPeople(await mountEditor(project), [{ id: 'm2', name: 'Ben', color: 0, place: null }]);

  expect(screen.queryByText('Ben')).toBeNull();
});

test('people who move draw no block again', async () => {
  const mounted = await mountEditor(project);
  const layouts = vi.spyOn(mounted.editor, 'layoutsFor');

  showPeople(mounted, [ben({ x: 1, y: 1, blocks: ['a1'] })]);

  expect(layouts).not.toHaveBeenCalled();
});

function watch({ editor }: MountedEditor): (WorkspacePlace | null)[] {
  const places: (WorkspacePlace | null)[] = [];
  editor.people.watchPlace((place) => places.push(place));
  return places;
}

test('the own place is told in workspace px, and null once the pointer has left', async () => {
  const mounted = await mountEditor(project);
  mounted.editor.workspace.setState({ camera: { x: 100, y: 0, zoom: 2 } });
  const places = watch(mounted);

  fireEvent.pointerMove(findBlock('step 0'), { pointerType: 'mouse', clientX: 140, clientY: 60 });
  fireEvent.pointerMove(document.body, { pointerType: 'mouse', clientX: 900, clientY: 0 });

  expect(places).toEqual([{ x: 20, y: 30, blocks: [] }, null]);
});

test('a selection is told at once, and stays told when the pointer leaves', async () => {
  const mounted = await mountEditor(project);
  const places = watch(mounted);

  act(() => {
    mounted.editor.view.setState({ selection: ['b1'] });
  });
  fireEvent.pointerMove(findBlock('step 0'), { pointerType: 'mouse', clientX: 5, clientY: 5 });
  fireEvent.pointerMove(document.body, { pointerType: 'mouse', clientX: 900, clientY: 0 });

  expect(places).toEqual([
    { x: 300, y: 0, blocks: ['b1'] },
    { x: 5, y: 5, blocks: ['b1'] },
    { x: 5, y: 5, blocks: ['b1'] },
  ]);
});

test('the place goes on being told while a block is dragged, though the lifted block covers the workspace', async () => {
  const mounted = await mountEditor(project);
  const places = watch(mounted);
  const mouse = { pointerId: 1, pointerType: 'mouse', button: 0 };
  // happy-dom has no layout.
  vi.spyOn(
    mounted.editor.elements.workspace as HTMLElement,
    'getBoundingClientRect',
  ).mockReturnValue(new DOMRect(0, 0, 800, 600));

  fireEvent.pointerDown(findBlock('step 0'), { ...mouse, clientX: 10, clientY: 30 });
  fireEvent.pointerMove(findBlock('step 0'), { ...mouse, clientX: 100, clientY: 130 });
  fireEvent.pointerMove(document.body, { ...mouse, clientX: 200, clientY: 230 });

  expect(places.at(-1)).toEqual({ x: 200, y: 230, blocks: [] });
});

test('a touch is told where it went down, not as it moves', async () => {
  const mounted = await mountEditor(project);
  const places = watch(mounted);
  const block = findBlock('step 0');
  const touch = { pointerType: 'touch', pointerId: 2 };

  fireEvent.pointerDown(block, { ...touch, clientX: 5, clientY: 5 });
  fireEvent.pointerMove(block, { ...touch, clientX: 90, clientY: 90 });
  fireEvent.pointerUp(block, { ...touch, clientX: 90, clientY: 90 });

  expect(places).toEqual([{ x: 5, y: 5, blocks: [] }]);
});
