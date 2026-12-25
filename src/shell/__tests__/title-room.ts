import { vi } from 'vitest';

/** The bar as the browser would lay it out: its width, and whether its title runs past its two lines. */
export interface TitleRoom {
  width: number;
  cut: boolean;
}

/** happy-dom lays nothing out: every bar measures what the returned room says, which a test changes as it goes. */
export function titleRoom(width: number): TitleRoom {
  const room: TitleRoom = { width, cut: true };
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return this.localName === 'ion-toolbar' ? room.width : 0;
  });
  vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.classList.contains('topbar-title') && room.cut ? 61 : 0;
  });
  return room;
}
