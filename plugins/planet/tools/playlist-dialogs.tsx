import type { ReactNode } from 'react';
import { AddToPlaylist } from './add-to-playlist';
import type { Dialog, DialogProps } from './planet-dialogs';
import { PlaylistWordsDialog } from './playlist-words-dialog';
import { deletePlaylistTask, reportPlaylistTask } from './playlist-tasks';
import { QuestionDialog, ReportDialog } from './question-dialogs';

const PLAYLIST_KINDS = [
  'playlistWords',
  'addToPlaylist',
  'deletePlaylist',
  'reportPlaylist',
] as const;

/** The dialogs about a playlist. */
export type PlaylistKind = (typeof PLAYLIST_KINDS)[number];

/** True when a dialog is about a playlist. */
export function isAboutPlaylist(dialog: Dialog): dialog is Extract<Dialog, { kind: PlaylistKind }> {
  return PLAYLIST_KINDS.some((kind) => kind === dialog.kind);
}

type Props = Omit<DialogProps<PlaylistKind>, 'showMaker'>;

/** The dialog about a playlist that is open now: its words, a project to add, or a question. */
export function PlaylistDialog({ planet, dialog, ask }: Props): ReactNode {
  switch (dialog.kind) {
    case 'playlistWords':
      return <PlaylistWordsDialog planet={planet} dialog={dialog} ask={ask} />;
    case 'addToPlaylist':
      return <AddToPlaylist planet={planet} dialog={dialog} ask={ask} />;
    case 'reportPlaylist':
      return (
        <ReportDialog
          planet={planet}
          ask={ask}
          words="reportPlaylistDialog"
          title={dialog.playlist.name}
          report={(reason) => reportPlaylistTask(planet.parts, dialog.playlist, reason)}
        />
      );
    case 'deletePlaylist':
      return (
        <QuestionDialog
          planet={planet}
          ask={ask}
          question={{
            words: 'deletePlaylistDialog',
            fill: { name: dialog.playlist.name },
            task: () => deletePlaylistTask(planet.parts, dialog.playlist),
          }}
        />
      );
  }
}
