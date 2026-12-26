import { useMemo, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { DialogBox, downloadFile } from '@rbs/plugin-api';
import type { PieceProps, PluginApi } from '@rbs/plugin-api';
import type { CodeGrid } from './code-grid';
import { drawPng, pathOf, QUIET_SQUARES } from './code-picture';
import { INK, PAPER } from './colors';
import { makeQrCode } from './make-qr-code';
import type { QrCodeRequest } from './services';
import { findShownCode } from './shown-code';
import './qr-code.css';

// Names that mean "this computer", wherever they are opened.
const OWN_NAMES = ['localhost', '127.0.0.1', '[::1]'];

function isOnlyHere(link: string): boolean {
  return OWN_NAMES.includes(new URL(link).hostname);
}

function CodePicture({ grid, label }: { grid: CodeGrid; label: string }): ReactNode {
  const squares = grid.side + QUIET_SQUARES * 2;
  return (
    <svg
      className="qr-code-picture"
      viewBox={`0 0 ${squares} ${squares}`}
      shapeRendering="crispEdges"
      role="img"
      aria-label={label}
    >
      <rect width={squares} height={squares} fill={PAPER} />
      <path d={pathOf(grid)} fill={INK} />
    </svg>
  );
}

async function savePicture(api: PluginApi, grid: CodeGrid, title: string): Promise<void> {
  const picture = await drawPng(grid);
  if (picture === null) api.notify('notSaved', { kind: 'warning' });
  else downloadFile(`${title}.png`, picture, picture.type);
}

type DialogProps = { api: PluginApi; request: QrCodeRequest; close: () => void };

function QrCodeDialog({ api, request, close }: DialogProps): ReactNode {
  const { link, title } = request;
  const grid = useMemo(() => makeQrCode(link), [link]);
  const find = (key: string) => api.text.find(key);
  const save = grid && {
    words: find('save'),
    press: () => void savePicture(api, grid, title),
  };
  return (
    <DialogBox
      role="dialog"
      title={find('title')}
      confirm={{ words: find('close'), press: close }}
      other={save}
    >
      <p className="qr-code-name">{title}</p>
      <div className="qr-code-body">
        {grid !== undefined && (
          <CodePicture grid={grid} label={find('pictureOf').replace('{link}', () => link)} />
        )}
        <div className="qr-code-words">
          <p>{find(grid === undefined ? 'tooLong' : 'howTo')}</p>
          <p className="qr-code-link">{link}</p>
          {isOnlyHere(link) && <p className="qr-code-note">{find('onlyHere')}</p>}
        </div>
      </div>
    </DialogBox>
  );
}

/** The dialog with a link's QR code, while another plugin shows one. */
export function QrCodePiece({ api }: PieceProps): ReactNode {
  const shown = findShownCode(api);
  const request = useSyncExternalStore(shown.subscribe, shown.read);
  if (request === null) return null;
  return (
    <QrCodeDialog
      api={api}
      request={request}
      close={() => {
        shown.change(null);
      }}
    />
  );
}
