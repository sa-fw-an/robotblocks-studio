// @vitest-environment happy-dom
import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, test } from 'vitest';
import { showWindow } from './window-setup';

afterEach(cleanup);

// Named projects, each stored, then a blank one open, then Home.
async function showHomeWithProjects(titles: readonly string[]) {
  const window = await showWindow();
  await act(async () => {
    for (const title of titles) {
      await window.projectStorage.renameProject(window.projectStorage.currentProject().id, title);
      await window.projectStorage.newProject();
    }
  });
  fireEvent.click(screen.getByRole('button', { name: 'Home' }));
  await screen.findByRole('button', { name: new RegExp(`^${titles[0] ?? ''}`) });
  return window;
}

const SEVEN_SONGS = ['Rain', 'Wind', 'Sea', 'Sun', 'Moon', 'Star', 'Snow'];

test('six projects or fewer need no search box', async () => {
  await showHomeWithProjects(SEVEN_SONGS.slice(0, 6));

  expect(screen.queryByRole('searchbox', { name: 'Find a project' })).toBeNull();
});

test('with more than six projects, typing in Find a project keeps only the cards that match', async () => {
  await showHomeWithProjects(SEVEN_SONGS);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a project' }), {
    target: { value: 'sn' },
  });

  expect(screen.getByRole('button', { name: /^Snow/ })).toBeTruthy();
  expect(screen.queryByRole('button', { name: /^Rain/ })).toBeNull();
});

test('a search that matches nothing says No projects match', async () => {
  await showHomeWithProjects(SEVEN_SONGS);

  fireEvent.change(screen.getByRole('searchbox', { name: 'Find a project' }), {
    target: { value: 'thunder' },
  });

  expect(screen.getByText('No projects match')).toBeTruthy();
});

test('My Projects has the same search, once there are more than six projects', async () => {
  await showHomeWithProjects(SEVEN_SONGS);
  fireEvent.click(screen.getByRole('button', { name: 'Close Home' }));
  fireEvent.click(screen.getByRole('button', { name: /, project menu$/ }));
  fireEvent.click(screen.getByRole('button', { name: /^Open…/ }));

  fireEvent.change(await screen.findByRole('searchbox', { name: 'Find a project' }), {
    target: { value: 'sn' },
  });

  expect(screen.getByRole('button', { name: 'Open Snow' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Open Rain' })).toBeNull();
});
