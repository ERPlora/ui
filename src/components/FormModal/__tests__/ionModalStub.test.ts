// The IonModal test double keeps what Ionic Vue does with an inline modal's content: it is mounted while presented
// and stays painted until `didDismiss`, so a window seen while its leave animation plays still shows what it had.
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

import { holdLeaveAnimations, IonModalStub } from './ionModalStub';

const open = ref(true);
const dismissed: string[] = [];

const Host = defineComponent({
  setup: () => () =>
    h(
      IonModalStub,
      { isOpen: open.value, onWillDismiss: () => dismissed.push('will'), onDidDismiss: () => dismissed.push('did') },
      { default: () => h('p', { 'data-testid': 'inside' }, 'Inside') },
    ),
});

const inside = (wrapper: ReturnType<typeof mount>) => wrapper.find('[data-testid="inside"]').exists();

const mounted: ReturnType<typeof mount>[] = [];
const mountHost = () => {
  const wrapper = mount(Host);
  mounted.push(wrapper);
  return wrapper;
};

let endLeaves: () => void = () => {};
afterEach(() => {
  for (const wrapper of mounted.splice(0)) wrapper.unmount();
  endLeaves();
  endLeaves = () => {};
  open.value = true;
  dismissed.splice(0);
});

describe('IonModalStub', () => {
  it('takes its content away as it closes when nothing holds its leave', async () => {
    const wrapper = mountHost();
    open.value = false;
    await nextTick();
    expect(inside(wrapper)).toBe(false);
    expect(dismissed).toEqual(['will', 'did']);
  });

  it('keeps its content painted while its leave is held, and takes it away at didDismiss', async () => {
    const wrapper = mountHost();
    endLeaves = holdLeaveAnimations();
    open.value = false;
    await nextTick();
    expect(inside(wrapper)).toBe(true);
    expect(dismissed).toEqual(['will']);
    endLeaves();
    await nextTick();
    expect(inside(wrapper)).toBe(false);
    expect(dismissed).toEqual(['will', 'did']);
  });

  it('opened again before its leave ends, keeps its content when that leave ends', async () => {
    const wrapper = mountHost();
    endLeaves = holdLeaveAnimations();
    open.value = false;
    await nextTick();
    open.value = true;
    await nextTick();
    endLeaves();
    await nextTick();
    expect(inside(wrapper)).toBe(true);
  });
});
