// The QR image of a printed paper (a ticket, an A4 invoice). VeriFactu's QR has to measure between 30 and 40 mm a side
// (Orden HAC/1177/2024, art. 21.1), from black dot to black dot: the images the Hub prints carry a white margin of two
// modules on each side, and the margin does not count. Without a layout engine here, the side is the printed image's
// (its own rule) times the share of it the code takes.
import { mount } from '@vue/test-utils';
import QRCode from 'qrcode';
import { describe, expect, it } from 'vitest';

import { PaperQrImage } from '..';
import source from './PaperQrImage.vue?raw';

/** The white margin of the QR images the Hub prints, in modules on each side. */
const MARGIN_MODULES = 2;
/** The AEAT's checking address, in production and in its testing environment. */
const SITES = ['https://www2.agenciatributaria.gob.es', 'https://prewww2.aeat.es'];
/** A short number, the default series' and one of 60 characters: the longer the address, the more modules. */
const NUMBERS = ['F1', 'FACT-2026-000003', 'N'.repeat(60)];

function address(site: string, number: string): string {
  return `${site}/wlpl/TIKE-CONT/ValidarQR?nif=B12345674&numserie=${encodeURIComponent(number)}&fecha=01-12-2026&importe=121.00`;
}

/** How many modules a side the QR of `text` has: drawn without margin at one pixel a module, its PNG's width. */
async function modulesOf(text: string): Promise<number> {
  const url = await QRCode.toDataURL(text, { errorCorrectionLevel: 'M', margin: 0, scale: 1 });
  const png = Uint8Array.from(atob(url.split(',')[1]), (char) => char.charCodeAt(0));
  return new DataView(png.buffer).getUint32(16);
}

/** The printed image's width and height, in millimetres, as its rule sets them. */
function printedImage(): [number, number] {
  const rule = /\.paper-qr-image \{([^}]*)\}/.exec(source.replace(/\s+/g, ' '))?.[1] ?? '';
  const side = (property: string) => Number(new RegExp(`(?:^|;) ?${property}: ([\\d.]+)mm;`).exec(rule)?.[1] ?? NaN);
  return [side('width'), side('height')];
}

describe('PaperQrImage', () => {
  it('draws the QR it is given, described for whoever cannot see it', () => {
    const image = mount(PaperQrImage, { props: { src: 'data:image/svg+xml;base64,PHN2Zy8+', alt: 'VeriFactu QR code' } });
    expect(image.element.tagName).toBe('IMG');
    expect(image.attributes('src')).toBe('data:image/svg+xml;base64,PHN2Zy8+');
    expect(image.attributes('alt')).toBe('VeriFactu QR code');
  });

  it.each(SITES.flatMap((site) => NUMBERS.map((number) => [site, number])))(
    'prints the QR of %s between 30 and 40 mm a side without its margin (number %s)',
    async (site, number) => {
      const modules = await modulesOf(address(site, number));
      // A QR symbol is 21 to 177 modules a side, in steps of 4 (ISO/IEC 18004): the count was read right.
      expect([(modules - 21) % 4, modules >= 21 && modules <= 177]).toEqual([0, true]);
      const code = modules / (modules + 2 * MARGIN_MODULES);
      for (const side of printedImage()) {
        expect(side * code).toBeGreaterThanOrEqual(30);
        expect(side * code).toBeLessThanOrEqual(40);
      }
    },
  );
});
