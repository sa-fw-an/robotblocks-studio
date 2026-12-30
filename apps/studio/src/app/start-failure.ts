import { BASE_ENGLISH, makeFindText } from '@rbs/app';

/** Puts plain words and a Reload button in the page when the app can't start or can't go on. They are always English, as the
 * chosen language's words may be what didn't load. */
export function showStartFailure(place: HTMLElement): void {
  const findText = makeFindText({}, BASE_ENGLISH);
  const splash = document.createElement('div');
  splash.className = 'rbs-splash';
  splash.role = 'alert';
  const words = document.createElement('p');
  words.textContent = findText('window.uncaughtFailure');
  const reload = document.createElement('button');
  reload.textContent = findText('storage.reload');
  reload.addEventListener('click', () => {
    location.reload();
  });
  splash.append(words, reload);
  place.replaceChildren(splash);
}
