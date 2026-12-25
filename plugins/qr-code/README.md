# qr-code plugin

Shows a link as a QR code: a picture that a phone's camera reads to open the link. It has no tool or button of its own. Other plugins, like Planet and Live room, offer **Show QR code** and ask for it.

## How it works

- **The dialog** (`qr-code-dialog.tsx`) shows the code, the link under it, and **Save as PNG**. The code is black on white in every theme, with the light border cameras need (`colors.ts`, `code-picture.ts`). For a link to `localhost` it says that no other device can open it.
- **Making a code** (`make-qr-code.ts`): the link's bytes, with the extra bytes that mend a damaged code (`code-bytes.ts`, `error-correction.ts`), in the smallest of 40 sizes they fit in (`code-sizes.ts`). They are drawn round the fixed marks (`fixed-marks.ts`), then flipped by the pattern that makes the code easiest to read (`flip-patterns.ts`). A link of more than 2331 bytes fits in no code, and the dialog says so.
- Nothing leaves the browser: the link is never sent anywhere to be drawn.

It is adapted from Project Nayuki's QR Code generator; see [NOTICE.md](../../NOTICE.md).

## Needs

None.

## Services it gives

- `qr-code`: `show({ link, title })` opens the dialog. Use it as an optional need, and offer no button while it is off.

## Messages it sends

None.
