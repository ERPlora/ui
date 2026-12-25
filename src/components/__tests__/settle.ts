import { flushPromises } from '@vue/test-utils';
import { nextTick } from 'vue';

/** Lets Vue render and Ionic's elements load. */
export async function settle(): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await nextTick();
    await flushPromises();
  }
}
