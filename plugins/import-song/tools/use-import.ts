import { useEffect, useState } from 'react';
import type { PluginApi, ToolProps } from '@rbs/plugin-api';
import { onOpenedSongs, takeOpenedSongs } from '../opened-songs';
import type { ImportSongService, NamedSong, SongReader } from '../services';
import { addParts, songParts } from '../song-parts';
import type { SongPart } from '../song-parts';

/** What the window says: a text key of the reader's plugin when the reader found a problem, else of this plugin. */
export type ImportMessage = { key: string; reader?: SongReader };

type FileRead = { songs: NamedSong[] } | { problem: ImportMessage };

function findReader(readers: readonly SongReader[], fileName: string): SongReader | undefined {
  const name = fileName.toLowerCase();
  return readers.find((reader) => reader.extensions.some((ending) => name.endsWith(ending)));
}

// The file's name ending chooses its reader.
async function readFile(readers: readonly SongReader[], file: File): Promise<FileRead> {
  const reader = findReader(readers, file.name);
  if (reader === undefined) return { problem: { key: 'unknownType' } };
  const bytes = await file.arrayBuffer().catch(() => undefined);
  if (bytes === undefined) return { problem: { key: 'notReadable' } };
  const read = reader.read(new Uint8Array(bytes));
  if ('problem' in read) return { problem: { key: read.problem, reader } };
  return read;
}

// A file opened outside the window, like by Open a file…, shows here as if chosen in it. Run after every
// draw, so it always shows with the newest `showSongs`; it shows a file only once.
function useOpenedSongs(showSongs: (songs: NamedSong[]) => void): void {
  useEffect(() => {
    const showWaiting = () => {
      const songs = takeOpenedSongs();
      if (songs !== undefined) showSongs(songs);
    };
    showWaiting();
    return onOpenedSongs(showWaiting);
  });
}

function useMessage(api: PluginApi) {
  const [message, setMessage] = useState<ImportMessage>({ key: 'noFile' });
  const say = (said: ImportMessage) => {
    setMessage(said);
    if (said.reader === undefined) api.announce(said.key);
    else said.reader.announce(said.key);
  };
  return { message, say };
}

// A song with no notes has no parts to add, and one with note lengths too odd to write gives none.
function songMessage(shown: readonly SongPart[] | undefined): string {
  if (shown === undefined) return 'notReadable';
  return shown.length > 0 ? 'fileRead' : 'noNotes';
}

function toggleChosen(parts: readonly SongPart[], index: number): SongPart[] {
  return parts.map((part, at) => (at === index ? { ...part, isChosen: !part.isChosen } : part));
}

/** Import Music's songs, parts and message, and everything its buttons can do. */
export function useImport({ api, toolWindow }: ToolProps) {
  const [songs, setSongs] = useState<NamedSong[]>([]);
  const [songIndex, setSongIndex] = useState(0);
  const [parts, setParts] = useState<SongPart[]>([]);
  const { message, say } = useMessage(api);
  const readers = api.services.get<ImportSongService>('import-song').listReaders();

  const showParts = (shown: SongPart[], said: ImportMessage) => {
    setParts(shown);
    toolWindow.setUnsavedWork(shown.length > 0);
    say(said);
  };
  const showSong = (all: readonly NamedSong[], index: number) => {
    const song = all[index]?.song;
    const shown = song === undefined ? [] : songParts(api, song);
    setSongIndex(index);
    showParts(shown ?? [], { key: songMessage(shown) });
  };
  const showFile = async (file: File) => {
    const read = await readFile(readers, file);
    setSongs('songs' in read ? read.songs : []);
    if ('songs' in read) showSong(read.songs, 0);
    else showParts([], read.problem);
  };
  useOpenedSongs((opened) => {
    setSongs(opened);
    showSong(opened, 0);
  });
  const toggle = (index: number) => {
    setParts(toggleChosen(parts, index));
  };
  const add = () => {
    addParts(api, parts);
    setSongs([]);
    showParts([], { key: 'added' });
  };
  const chooseSong = (index: number) => {
    showSong(songs, index);
  };
  return { readers, songs, songIndex, parts, message, showFile, chooseSong, toggle, add };
}

/** Everything Import Music's window can read and do. */
export type Importer = ReturnType<typeof useImport>;
