import type { ReactNode } from 'react';
import { AddToPlaylist } from './add-to-playlist';
import { AskDialog } from './ask-dialog';
import type { Dialog, DialogProps } from './planet-dialogs';
import { PlaylistWordsDialog } from './playlist-words-dialog';
import { reportPlaylistTask } from './playlist-tasks';
import { useFormTask } from './use-form-task';
import { WordsDialog } from './words-dialog';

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

function ReportQuestion({ planet, dialog, ask }: Omit<DialogProps<'reportPlaylist'>, 'showMaker'>) {
  const close = () => {
    ask(null);
  };
  const { status, send } = useFormTask(planet, close);
  return (
    <WordsDialog
      api={planet.api}
      words="reportPlaylistDialog"
      title={dialog.playlist.name}
      status={status}
      confirm={(typed) => {
        send(() => reportPlaylistTask(planet.parts, dialog.playlist, typed));
      }}
      cancel={close}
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
