import { afterEach, describe, expect, it } from 'vitest';

import { CLEARANCE_GAP_PX, clearOfControls, placeClearOfControls, SHORT_STRETCH_PX, type StackRoom } from './toast-clearance';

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

  // The notice of what a window saved comes while the window slides away, and rose above the fields it was taking with it.
  it('looks through a dialog on its way out to the page it leaves, and not through one that is open', () => {
    const dialog = element('<ion-modal><ion-input></ion-input></ion-modal>') as HTMLElement & { presented: boolean };
    const field = dialog.firstElementChild!;
    const button = element('<ion-button>Print</ion-button>');
    screen([at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800), at(button, 600, 700, 700, 724), at(dialog, 0, 0, 1280, 800), at(field, 500, 600, 800, 728)]);
    dialog.presented = true;
    expect(clearOfControls(ROOM, [])).toBe(600 - CLEARANCE_GAP_PX);
    dialog.presented = false;
    expect(clearOfControls(ROOM, [])).toBe(700 - CLEARANCE_GAP_PX);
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

  // Billing › Issuer at a desk: the toast over the tab bar lay on the top edge of the field under «Payment details».
  it('counts a control that comes under its very edge, by a pixel', () => {
    screen([at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800), at(element('<ion-input></ion-input>'), 300, FLOOR - 1, 900, FLOOR + 50)]);
    expect(clearOfControls(ROOM, [])).toBe(FLOOR - 1 - CLEARANCE_GAP_PX);
    screen([at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800), at(element('<ion-input></ion-input>'), 300, 600, 900, FLOOR - 56 + 1)]);
    expect(clearOfControls(ROOM, [])).toBe(600 - CLEARANCE_GAP_PX);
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

// Online orders › Orders on a tablet held sideways: the card of a new order under the bar at the right lay on the first
// row's «Accept» and «Reject», and a tap meant for «Accept» landed on the card. A toast and that card follow one rule.
describe('a notice of the shell placed clear of the controls under it', () => {
  /** The card of a new notice under the bar of a tablet held sideways (1280 × 800): 380 wide, 153 high, at y=72. */
  const CARD = { edge: 'top', left: 880, right: 1260, height: 153, start: 72 } as const;
  const MIDDLE = 400;
  const page = () => at(element('<div class="ion-page"></div>'), 0, 0, 1280, 800);

  it('stays where it stands when nothing under it is a control', () => {
    screen([page(), at(element('<h2>Orders</h2>'), 900, 90, 1100, 120)]);
    expect(placeClearOfControls(CARD, MIDDLE, [])).toEqual({ at: 72, seeThrough: false });
  });

  it('moves past the controls at its edge to the first band clear of them, a short stretch at most', () => {
    screen([page(), at(element('<ion-searchbar></ion-searchbar>'), 900, 88, 1240, 132)]);
    expect(placeClearOfControls(CARD, MIDDLE, [])).toEqual({ at: 132 + CLEARANCE_GAP_PX, seeThrough: false });
  });

  it('with no band clear of controls within the stretch, keeps its place and lets taps through', () => {
    screen([
      page(),
      at(element('<ion-searchbar></ion-searchbar>'), 900, 88, 1240, 132),
      at(element('<div role="button">Total</div>'), 880, 150, 1000, 190),
      at(element('<ion-button>Accept</ion-button>'), 1171, 201, 1215, 245),
      at(element('<ion-button>Reject</ion-button>'), 1219, 201, 1263, 245),
      at(element('<ion-button>Accept</ion-button>'), 1171, 254, 1215, 298),
    ]);
    expect(placeClearOfControls(CARD, MIDDLE, [])).toEqual({ at: 72, seeThrough: true });
  });

  it('goes as far as the stretch and its height reach from where it stands, no further', () => {
    const below = CARD.start + SHORT_STRETCH_PX - CLEARANCE_GAP_PX;
    screen([page(), at(element('<ion-button>Accept</ion-button>'), 1171, 72, 1215, below)]);
    expect(placeClearOfControls(CARD, MIDDLE, [])).toEqual({ at: below + CLEARANCE_GAP_PX, seeThrough: false });
    screen([page(), at(element('<ion-button>Accept</ion-button>'), 1171, 72, 1215, below + 1)]);
    expect(placeClearOfControls(CARD, MIDDLE, [])).toEqual({ at: 72, seeThrough: true });
  });

  it('never into the half of the window past `middle`, however far the stretch would reach', () => {
    screen([page(), at(element('<ion-button>Accept</ion-button>'), 1171, 72, 1215, 100)]);
    expect(placeClearOfControls(CARD, 200 + CARD.height, [])).toEqual({ at: 100 + CLEARANCE_GAP_PX, seeThrough: false });
    expect(placeClearOfControls(CARD, 100 + CARD.height, [])).toEqual({ at: 72, seeThrough: true });
  });

  it('at the bottom edge rises the same way, never above the middle', () => {
    screen([page(), at(element('<ion-button>Download QR</ion-button>'), 716, 680, 804, 724)]);
    expect(placeClearOfControls({ ...ROOM, start: FLOOR }, MIDDLE, [])).toEqual({ at: 680 - CLEARANCE_GAP_PX, seeThrough: false });
    expect(placeClearOfControls({ ...ROOM, start: FLOOR }, 700, [])).toEqual({ at: FLOOR, seeThrough: true });
  });

  it('looks through its own elements to what a tap would reach without them', () => {
    const card = element('<article><ion-button>See the orders</ion-button></article>');
    screen([page(), at(element('<h2>Orders</h2>'), 900, 90, 1100, 120)], [at(card.firstElementChild!, 1100, 160, 1200, 200), at(card, 880, 72, 1260, 225)]);
    expect(placeClearOfControls(CARD, MIDDLE, [card])).toEqual({ at: 72, seeThrough: false });
  });
});
