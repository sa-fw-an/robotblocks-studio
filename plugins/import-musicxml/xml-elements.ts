/** The child elements of an element with this tag name, in order. Tag names are matched exactly. */
export function childrenNamed(element: Element, name: string): Element[] {
  return [...element.children].filter((child) => child.tagName === name);
}

/** The first child element with this tag name. */
export function childNamed(element: Element, name: string): Element | undefined {
  return [...element.children].find((child) => child.tagName === name);
}

/** The text of the first child element with this tag name, trimmed, or '' when there is none. */
export function childText(element: Element, name: string): string {
  return childNamed(element, name)?.textContent.trim() ?? '';
}

/** The number in the first child element with this tag name, or undefined when there is none. */
export function childNumber(element: Element, name: string): number | undefined {
  const text = childText(element, name);
  const value = Number(text);
  return text === '' || !Number.isFinite(value) ? undefined : value;
}

/** Whether an element or any element inside it has this tag name. */
export function holds(element: Element, name: string): boolean {
  return element.getElementsByTagName(name).length > 0;
}
