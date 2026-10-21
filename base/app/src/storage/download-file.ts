// Some browsers start the download only after the click returns, so the address must live a little longer.
const KEEP_ADDRESS_MS = 1000;

/** Hands the user a file to save, as a download. Works in every browser, including iPad (10 §8). */
export function downloadFile(fileName: string, bytes: Uint8Array, type: string): void {
  const address = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type }));
  const link = document.createElement('a');
  link.href = address;
  link.download = fileName;
  link.click();
  setTimeout(() => {
    URL.revokeObjectURL(address);
  }, KEEP_ADDRESS_MS);
}
