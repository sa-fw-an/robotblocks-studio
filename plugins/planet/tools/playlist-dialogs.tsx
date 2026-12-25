import type { ReactNode } from 'react';
import { AddToPlaylist } from './add-to-playlist';
import { AskDialog } from './ask-dialog';
import type { Dialog, DialogProps } from './planet-dialogs';
import { PlaylistWordsDialog } from './playlist-words-dialog';
import { MOST_REASON_CHARS, WordsDialog } from './words-dialog';

/** The dialogs about a playlist. */
export type PlaylistKind = 'playlistWords' | 'addToPlaylist' | 'deletePlaylist' | 'reportPlaylist';

/** True when a dialog is about a playlist. */
export function isAboutPlaylist(dialog: Dialog): dialog is Extract<Dialog, { kind: PlaylistKind }> {
  return ['playlistWords', 'addToPlaylist', 'deletePlaylist', 'reportPlaylist'].includes(
    dialog.kind,
  );
}

type Props = Omit<DialogProps<PlaylistKind>, 'showMaker'>;

function ReportQuestion({ planet, dialog, ask }: Omit<DialogProps<'reportPlaylist'>, 'showMaker'>) {
  const label = planet.api.text.find('reportDialog.reason');
  return (
    <WordsDialog
      api={planet.api}
      words="reportPlaylistDialog"
      box={{ label, mostChars: MOST_REASON_CHARS, isNeeded: false }}
      title={dialog.playlist.name}
      confirm={(typed) => {
        ask(null);
        planet.reportPlaylist(dialog.playlist, typed);
      }}
      cancel={() => {
        ask(null);
      }}
    />
  );
}

/** The dialog about a playlist that is open now: its words, a project to add, or a question. */
export function PlaylistDialog({ planet, dialog, ask }: Props): ReactNode {
  switch (dialog.kind) {
    case 'playlistWords':
      return <PlaylistWordsDialog planet={planet} dialog={dialog} ask={ask} />;
    case 'addToPlaylist':
      return <AddToPlaylist planet={planet} dialog={dialog} ask={ask} />;
    case 'reportPlaylist':
      return <ReportQuestion planet={planet} dialog={dialog} ask={ask} />;
    default:
      return (
        <AskDialog
          api={planet.api}
          words="deletePlaylistDialog"
          fill={{ name: dialog.playlist.name }}
          confirm={() => {
            ask(null);
            planet.deletePlaylist(dialog.playlist);
          }}
          cancel={() => {
            ask(null);
          }}
        />
      );
  }
}
