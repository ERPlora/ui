import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { giveBackTheKeyboardRoom } from './keyboard-room';

/** Ionic's room for the keyboard under a content, as it sets it when a field takes the cursor. */
const ROOM = '--keyboard-offset';
const LONG_ENOUGH = 1000;

function contentWith(...fields: string[]): { content: HTMLElement; boxes: HTMLElement[]; button: HTMLButtonElement } {
  const content = document.body.appendChild(document.createElement('ion-content'));
  const boxes = fields.map((tag) => {
    const field = content.appendChild(document.createElement(tag));
    return field.appendChild(document.createElement(tag === 'ion-input' ? 'input' : 'textarea'));
  });
  const button = content.appendChild(document.createElement('button'));
  return { content, boxes, button };
}

const roomOf = (content: HTMLElement): string => content.style.getPropertyValue(ROOM);

function takeCursor(box: HTMLElement, content: HTMLElement): void {
  box.focus();
  content.style.setProperty(ROOM, '290px');
}

let release: () => void = () => undefined;
beforeEach(() => {
  vi.useFakeTimers();
  release = giveBackTheKeyboardRoom(document);
});
afterEach(() => {
  release();
  vi.useRealTimers();
  document.body.replaceChildren();
});

describe('giveBackTheKeyboardRoom', () => {
  it.each(['ion-input', 'ion-textarea'])('gives the room back once an %s loses the cursor to a button', (tag) => {
    const { content, boxes, button } = contentWith(tag);
    takeCursor(boxes[0]!, content);

    button.focus();
    vi.advanceTimersByTime(LONG_ENOUGH);

    expect(roomOf(content)).toBe('0px');
  });

  it('gives it back when nothing takes the cursor', () => {
    const { content, boxes } = contentWith('ion-textarea');
    takeCursor(boxes[0]!, content);

    boxes[0]!.blur();
    vi.advanceTimersByTime(LONG_ENOUGH);

    expect(roomOf(content)).toBe('0px');
  });

  it('keeps it while the cursor goes from one field to another: the keyboard stays open', () => {
    const { content, boxes } = contentWith('ion-input', 'ion-textarea');
    takeCursor(boxes[0]!, content);

    boxes[1]!.focus();
    vi.advanceTimersByTime(LONG_ENOUGH);

    expect(roomOf(content)).toBe('290px');
  });

  it('keeps it when the field takes the cursor again at once', () => {
    const { content, boxes } = contentWith('ion-textarea');
    takeCursor(boxes[0]!, content);

    boxes[0]!.blur();
    boxes[0]!.focus();
    vi.advanceTimersByTime(LONG_ENOUGH);

    expect(roomOf(content)).toBe('290px');
  });

  it('keeps it when the cursor comes back a moment later, before the wait is over', () => {
    const { content, boxes } = contentWith('ion-input', 'ion-textarea');
    takeCursor(boxes[0]!, content);

    boxes[0]!.blur();
    vi.advanceTimersByTime(100);
    boxes[1]!.focus();
    vi.advanceTimersByTime(LONG_ENOUGH);

    expect(roomOf(content)).toBe('290px');
  });

  it('gives back the room of the page left when the cursor goes to a field of another one', () => {
    const left = contentWith('ion-input');
    const next = contentWith('ion-input');
    takeCursor(left.boxes[0]!, left.content);

    takeCursor(next.boxes[0]!, next.content);
    vi.advanceTimersByTime(LONG_ENOUGH);

    expect(roomOf(left.content)).toBe('0px');
    expect(roomOf(next.content)).toBe('290px');
  });

  it('writes nothing on a content that keeps no room', () => {
    const { content, boxes } = contentWith('ion-input');

    boxes[0]!.focus();
    boxes[0]!.blur();
    vi.advanceTimersByTime(LONG_ENOUGH);

    expect(roomOf(content)).toBe('');
  });

  it('stops once released', () => {
    const { content, boxes } = contentWith('ion-input');
    takeCursor(boxes[0]!, content);

    release();
    boxes[0]!.blur();
    vi.advanceTimersByTime(LONG_ENOUGH);

    expect(roomOf(content)).toBe('290px');
  });
});
