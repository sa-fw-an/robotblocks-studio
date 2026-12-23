// @vitest-environment happy-dom
import { useRef } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { glideFromGhost, useGlide } from '../src/editor/block-glide';
import { makeToyProject } from './editor-test-base';
import { mountEditor } from './editor-mount';

afterEach(() => {
  cleanup();
  document.documentElement.removeAttribute('style');
});

const GHOST = { x: 500, y: 500 };

// Stands in for a drawn block, which glides from where it was last drawn.
function DrawnBlock({ id }: { id: string }) {
  const element = useRef<HTMLDivElement>(null);
  useGlide(element, id, { x: 0, y: 0 });
  return <div ref={element} style={{ '--rbs-motion-settle': '140ms' } as object} />;
}

async function dropFromGhost(id: string): Promise<void> {
  const project = makeToyProject({ [id]: { name: 'toy.stop' } }, [{ top: id, x: 0, y: 0 }]);
  const mounted = await mountEditor(project);
  cleanup();
  await Promise.resolve();
  const layouts = mounted.editor.layoutsFor(project);
  glideFromGhost(layouts, { top: id, ids: new Set([id]) }, GHOST);
}

function watchAnimations() {
  const animate = vi.fn();
  HTMLElement.prototype.animate = animate;
  HTMLElement.prototype.getAnimations = () => [];
  return animate;
}

test('a dropped block glides in from the ghost', async () => {
  const animate = watchAnimations();
  await dropFromGhost('a1');

  render(<DrawnBlock id="a1" />);

  expect(animate).toHaveBeenCalledOnce();
});

test('a dropped block that was out of view does not glide when it is scrolled to later', async () => {
  const animate = watchAnimations();
  await dropFromGhost('b1');
  await new Promise((resolve) => requestAnimationFrame(resolve));

  render(<DrawnBlock id="b1" />);

  expect(animate).not.toHaveBeenCalled();
});
