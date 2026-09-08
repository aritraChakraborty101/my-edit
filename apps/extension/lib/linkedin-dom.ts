/**
 * Every LinkedIn-specific selector and DOM quirk lives here. LinkedIn ships
 * markup changes often — when suggestions stop appearing, this is the file to
 * fix first.
 *
 * As of 2026-09 LinkedIn's post + comment composers are Quill editors:
 *   <div class="ql-editor" contenteditable="true" role="textbox">
 *     <p>line one</p><p>line two</p>
 *   </div>
 */

const COMPOSER_SELECTORS = [
  'div.ql-editor[contenteditable="true"]',
  '[role="textbox"][contenteditable="true"]',
];

export function isComposer(node: EventTarget | null): node is HTMLElement {
  return (
    node instanceof HTMLElement &&
    COMPOSER_SELECTORS.some((sel) => node.matches(sel))
  );
}

export function findComposerFrom(node: EventTarget | null): HTMLElement | null {
  if (!(node instanceof Node)) return null;
  const el = node instanceof HTMLElement ? node : node.parentElement;
  return el?.closest<HTMLElement>(COMPOSER_SELECTORS.join(',')) ?? null;
}

export function activeComposer(): HTMLElement | null {
  return findComposerFrom(document.activeElement);
}

/** The block element (paragraph) that currently holds the caret. */
function caretBlock(composer: HTMLElement): HTMLElement | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;
  const node = selection.getRangeAt(0).startContainer;
  const el = node instanceof HTMLElement ? node : node.parentElement;
  if (!el || !composer.contains(el)) return null;
  return (el.closest('p, div') as HTMLElement) ?? composer;
}

export interface CaretContext {
  /** Text from the start of the current block up to the caret. */
  prefix: string;
  /** The full composer text. */
  full: string;
  /** True when the selection is collapsed (a plain caret, no range). */
  collapsed: boolean;
}

export function readCaretContext(composer: HTMLElement): CaretContext | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;

  const range = selection.getRangeAt(0);
  const collapsed = selection.isCollapsed;

  const block = caretBlock(composer);
  let prefix = '';
  if (block) {
    const pre = range.cloneRange();
    pre.selectNodeContents(block);
    pre.setEnd(range.startContainer, range.startOffset);
    prefix = pre.toString();
  }

  return {
    prefix: prefix.replace(/\s+/g, ' ').trimStart(),
    full: (composer.innerText || '').replace(/\s+/g, ' ').trim(),
    collapsed,
  };
}

/** Screen rect of the caret, for positioning the ghost overlay. */
export function caretRect(): DOMRect | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return null;

  const range = selection.getRangeAt(0).cloneRange();
  const rects = range.getClientRects();
  if (rects.length > 0) return rects[rects.length - 1]!;

  // Collapsed caret at the end of a text node reports no rects — insert a
  // temporary marker to measure.
  const marker = document.createElement('span');
  marker.textContent = '​';
  range.insertNode(marker);
  const rect = marker.getBoundingClientRect();
  marker.remove();
  selection.removeAllRanges();
  selection.addRange(range);
  return rect;
}

/** Insert accepted text at the caret. Quill observes the resulting input event. */
export function insertAtCaret(composer: HTMLElement, text: string): void {
  composer.focus();
  const ok = document.execCommand('insertText', false, text);
  if (ok) return;

  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0) return;
  const range = selection.getRangeAt(0);
  range.deleteContents();
  const node = document.createTextNode(text);
  range.insertNode(node);
  range.setStartAfter(node);
  range.collapse(true);
  selection.removeAllRanges();
  selection.addRange(range);
  composer.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
}
