/** What a QR code opens: its link, and what it is, like a project's title. */
export type QrCodeRequest = { link: string; title: string };

/** The `qr-code` service: shows a link as a picture that a phone's camera can open. */
export type QrCodeService = {
  /** Opens a dialog with the link's QR code, the link under it, and a way to save the picture. */
  show(request: QrCodeRequest): void;
};
