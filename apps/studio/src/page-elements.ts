/** Adds an element with this text to the end of the parent, and gives it back. */
export function addElement<Tag extends keyof HTMLElementTagNameMap>(
  parent: HTMLElement,
  tag: Tag,
  text = '',
): HTMLElementTagNameMap[Tag] {
  const element = document.createElement(tag);
  element.textContent = text;
  parent.append(element);
  return element;
}

/** Adds a button with this text that calls `onClick` when pressed. */
export function addButton(parent: HTMLElement, text: string, onClick: () => void): void {
  addElement(parent, 'button', text).addEventListener('click', onClick);
}
