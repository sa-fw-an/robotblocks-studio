import { fireEvent, render, screen } from '@testing-library/react';
import { makeToolWindowStandIn } from '@rbs/kernel';
import type { Project, ToolWindow } from '@rbs/plugin-api';
import { PhraseMakerView } from '../tools/phrase-maker-view';
import { makeProject } from './projects';
import { startPhraseMaker } from './start-phrase-maker';

function makeToolWindow(openedFrom?: string): ToolWindow {
  return { ...makeToolWindowStandIn(), openedFrom };
}

export async function showPhraseMaker(
  project: Project = makeProject(),
  hasDrums = true,
  openedFrom?: string,
  bpm?: number,
) {
  const started = await startPhraseMaker(project, hasDrums, bpm);
  render(<PhraseMakerView api={started.api} toolWindow={makeToolWindow(openedFrom)} />);
  return started;
}

export async function showWithTurtle() {
  const started = await startPhraseMaker(makeProject(), true, undefined, { hasTurtle: true });
  render(<PhraseMakerView api={started.api} toolWindow={makeToolWindow()} />);
  return started;
}

export function cell(row: string, note: number): HTMLElement {
  return screen.getByRole('button', { name: `${row}, note ${note}` });
}

// The less used actions are in the ⋯ menu, as a person finds them.
export function chooseMore(name: string): void {
  fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
  fireEvent.click(screen.getByRole('menuitem', { name }));
}
