// Ionic's `ion-segment` comes with its drag gesture on, and with it a tap changes the tab as the finger lifts, before
// the browser makes the click of that tap. When the new tab reshapes what is around (more free times that make a
// window taller and move it, a bar of another height), that click lands on whatever the new tab put under the finger:
// a tap on a tab chose a time nobody touched. The patch turns the gesture off unless a segment asks for it, so a tab
// changes on the click, which has already landed on the tab.
import { IonSegment, IonSegmentButton } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h, nextTick } from 'vue';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('@ionic/core patch: ion-segment', () => {
  it('changes tab on the click of a tap, not as the finger lifts: its drag gesture is off by default', async () => {
    const wrapper = mount(
      () =>
        h(IonSegment, { value: 'morning' }, () => [
          h(IonSegmentButton, { value: 'morning' }, () => 'Morning'),
          h(IonSegmentButton, { value: 'afternoon' }, () => 'Afternoon'),
        ]),
      { attachTo: document.body },
    );
    await nextTick();
    const segment = wrapper.get('ion-segment').element as HTMLIonSegmentElement;
    expect(segment.swipeGesture).toBe(false);
    wrapper.unmount();
  });
});
