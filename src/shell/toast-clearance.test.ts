import { afterEach, describe, expect, it } from 'vitest';

import { CLEARANCE_GAP_PX, clearOfControls, type StackRoom } from './toast-clearance';

interface Placed {
  el: Element;
  rect: { left: number; top: number; right: number; bottom: number };
}

const original = document.elementsFromPoint;

/**
 * A screen laid out as `placed`, the first painted lowest: what a tap at a point reaches is the last one that holds it,
 * as the browser hit-tests. `over` are painted above everything, as the toasts are.
 */
function screen(placed: Placed[], over: Placed[] = []): void {
  for (const each of [...placed, ...over]) {
    const { left, top, right, bottom } = each.rect;
    (each.el as HTMLElement).getBoundingClientRect = () => DOMRect.fromRect({ x: left, y: top, width: right - left, height: bottom - top });
  }
  const holds = (each: Placed, x: number, y: number) =>
    x >= each.rect.left && x <= each.rect.right && y >= each.rect.top && y <= each.rect.bottom;
  document.elementsFromPoint = (x: number, y: number) =>
    [...over, ...[...placed].reverse()].filter((each) => holds(each, x, y)).map((each) => each.el);
}

function element(html: string): Element {
  const holder = document.createElement('div');
  holder.innerHTML = html;
  const el = holder.firstElementChild!;
  document.body.append(el);
  return el;
}

const at = (el: Element, left: number, top: number, right: number, bottom: number): Placed => ({ el, rect: { left, top, right, bottom } });

/** A toast 390 px wide and 56 px high, centred on a tablet held sideways (1280 × 800), with its foot at y=730. */
const FLOOR = 730;
const ROOM: StackRoom = { edge: 'bottom', left: 445, right: 835, height: 56, start: FLOOR, limit: 12 };

afterEach(() => {
  document.elementsFromPoint = original;
  document.body.replaceChildren();
});

describe('the foot of the bottom stack, clear of the controls of the screen', () => {
  it('stays on its floor when nothing under it is a control: text, a picture, a card', () => {
    const page = element('<div class="ion-page"></div>');
    screen([at(page, 0, 0, 1280, 800), at(element('<p>The QR</p>'), 400, 600, 900, 790), at(element('<img alt="QR">'), 560, 700, 720, 790)]);
    expect(clearOfControls(ROOM, [])).toBe(FLOOR);
  });

  // Online orders › Settings in a tablet held sideways: «Link copied» sat on «Print QR» and «Download QR», at the
  // foot of the page, and a tap on «Download QR» touched the toast.
  it('rises above the buttons it would cover, leaving room between', () => {
    screen([
      at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800),
      at(element('<ion-button>Print QR</ion-button>'), 600, 680, 700, 724),
      at(element('<ion-button>Download QR</ion-button>'), 716, 680, 804, 724),
    ]);
    expect(clearOfControls(ROOM, [])).toBe(680 - CLEARANCE_GAP_PX);
  });

  it('rises above each control in turn until the band under it is clear', () => {
    screen([
      at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800),
      at(element('<button>Save</button>'), 700, 690, 800, 728),
      at(element('<input aria-label="Notes">'), 300, 620, 900, 670),
    ]);
    expect(clearOfControls(ROOM, [])).toBe(620 - CLEARANCE_GAP_PX);
  });

  it('is not moved by a control beside it, past either side', () => {
    screen([
      at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800),
      at(element('<ion-button>Back</ion-button>'), 300, 680, 440, 724),
      at(element('<ion-button>Next</ion-button>'), 840, 680, 1000, 724),
    ]);
    expect(clearOfControls(ROOM, [])).toBe(FLOOR);
  });

  it('looks through the toasts: under them is what a tap would reach without them', () => {
    const stack = element('<section data-testid="toast-stack"><div class="ep-toast">Link copied</div></section>');
    screen(
      [at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800), at(element('<ion-button>Download QR</ion-button>'), 716, 680, 804, 724)],
      [at(stack.firstElementChild!, 445, 674, 835, 730), at(stack, 0, 12, 1280, 784)],
    );
    expect(clearOfControls(ROOM, [stack])).toBe(680 - CLEARANCE_GAP_PX);
  });

  it('counts whatever a tap acts on, also through what it holds', () => {
    const controls = [
      '<button><span data-id="inner">Undo</span></button>',
      '<a href="/orders">Orders</a>',
      '<input>',
      '<textarea></textarea>',
      '<select></select>',
      '<ion-button>Save</ion-button>',
      '<ion-toggle></ion-toggle>',
      '<ion-checkbox></ion-checkbox>',
      '<ion-select></ion-select>',
      '<ion-input></ion-input>',
      '<ion-item button>Row</ion-item>',
      '<ion-segment-button>Day</ion-segment-button>',
      '<div role="button">More</div>',
      '<div role="switch"></div>',
      '<table><tbody><tr tabindex="0" data-id="control"><td data-id="inner">A row that opens</td></tr></tbody></table>',
    ];
    for (const html of controls) {
      document.body.replaceChildren();
      const outer = element(html);
      const control = outer.querySelector('[data-id="control"]') ?? outer;
      const hit = outer.querySelector('[data-id="inner"]') ?? control;
      screen([at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800), at(control, 600, 680, 700, 724), at(hit, 600, 680, 700, 724)]);
      expect(clearOfControls(ROOM, []), html).toBe(680 - CLEARANCE_GAP_PX);
    }
  });

  it('none when no band up to the ceiling is clear of controls', () => {
    const fields = Array.from({ length: 15 }, (_, row) => at(element('<ion-input></ion-input>'), 16, 10 + row * 50, 1264, 54 + row * 50));
    screen([at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800), ...fields]);
    expect(clearOfControls(ROOM, [])).toBeUndefined();
  });

  // A form that fills the screen is read as the toast comes: each point once, or the toast is late on a tablet.
  it('reads each point of the screen once at most, however many places it tries', () => {
    const fields = Array.from({ length: 15 }, (_, row) => at(element('<ion-input></ion-input>'), 16, 10 + row * 50, 1264, 54 + row * 50));
    screen([at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800), ...fields]);
    const hitTest = document.elementsFromPoint;
    const points: string[] = [];
    document.elementsFromPoint = (x, y) => {
      points.push(`${x},${y}`);
      return hitTest(x, y);
    };
    clearOfControls(ROOM, []);
    expect(points.length).toBeGreaterThan(0);
    expect(points.length).toBe(new Set(points).size);
  });
});

// At the top edge the point of sale says a round went to the kitchen: on a phone the toast lay on the bar at the top of
// the screen, its Back and its bell.
describe('the top of the top stack, clear of the controls of the screen', () => {
  const TOP: StackRoom = { edge: 'top', left: 16, right: 359, height: 56, start: 12, limit: 651 };

  it('stays at the top edge when nothing under it is a control', () => {
    screen([at(element('<div class="ion-page"></div>'), 0, 0, 375, 667), at(element('<h1>Point of sale</h1>'), 60, 10, 300, 56)]);
    expect(clearOfControls(TOP, [])).toBe(12);
  });

  it('goes down below the controls of the bar at the top, leaving room between', () => {
    screen([
      at(element('<div class="ion-page"></div>'), 0, 0, 375, 667),
      at(element('<ion-back-button></ion-back-button>'), 4, 8, 48, 52),
      at(element('<ion-button>Notices</ion-button>'), 320, 8, 368, 52),
    ]);
    expect(clearOfControls(TOP, [])).toBe(52 + CLEARANCE_GAP_PX);
  });

  it('none when no band down to its limit is clear of controls', () => {
    const tiles = Array.from({ length: 13 }, (_, row) => at(element('<ion-button></ion-button>'), 16, row * 50, 359, row * 50 + 44));
    screen([at(element('<div class="ion-page"></div>'), 0, 0, 375, 667), ...tiles]);
    expect(clearOfControls(TOP, [])).toBeUndefined();
  });
});
