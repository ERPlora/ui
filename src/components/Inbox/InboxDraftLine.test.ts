import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';

import UserAvatar from '../UserAvatar/UserAvatar.vue';
import * as components from '../index';
import { mountPiece, unmountAll } from './__tests__/harness';
import InboxDraftLine from './InboxDraftLine.vue';

type Control = HTMLElement & { disabled?: boolean };

const mountLine = (props: Record<string, unknown> = {}, locale = 'en'): VueWrapper =>
  mountPiece(InboxDraftLine, { props: { author: 'Marta Sanz', time: 'yesterday 19:32', testid: 'draft', ...props }, locale });

const take = (wrapper: VueWrapper) => wrapper.find('[data-testid="draft-take"]');

afterEach(unmountAll);

describe('InboxDraftLine', () => {
  it('is exported from @erplora/ui/components', () => {
    expect(components.InboxDraftLine).toBe(InboxDraftLine);
  });

  it('says whose draft it is and when it was saved, beside their avatar, in the person’s language', () => {
    const wrapper = mountLine();
    expect(wrapper.get('[data-testid="draft"]').text()).toContain('Marta Sanz’s draft · saved yesterday 19:32');
    expect(wrapper.getComponent(UserAvatar).props('name')).toBe('Marta Sanz');
    expect(mountLine({ time: 'ayer 19:32' }, 'es').text()).toContain('Borrador de Marta Sanz · guardado ayer 19:32');
  });

  it('says that someone is writing a reply right now, as news a screen reader hears without the button', () => {
    const wrapper = mountLine({ typing: true });
    const line = wrapper.get('[data-testid="draft"]');
    expect(wrapper.get('[role="status"]').text()).toBe('Marta Sanz is writing a reply');
    expect(line.attributes('role')).toBeUndefined();
    expect(line.attributes('data-tone')).toBe('info');
    expect(mountLine({ typing: true }, 'es').text()).toContain('Marta Sanz está escribiendo una respuesta');
    expect(mountLine().get('[data-testid="draft"]').attributes('data-tone')).toBe('warning');
  });

  it('offers «Take the draft» only when the page allows it, and asks for it', async () => {
    expect(take(mountLine()).exists()).toBe(false);
    const wrapper = mountLine({ canTake: true });
    expect(take(wrapper).text()).toBe('Take the draft');
    expect(take(mountLine({ canTake: true }, 'es')).text()).toBe('Tomar el borrador');
    await take(wrapper).trigger('click');
    expect(wrapper.emitted('take')).toHaveLength(1);
  });

  it('cannot be asked twice while it is being taken', async () => {
    const wrapper = mountLine({ canTake: true, pending: true });
    expect((take(wrapper).element as Control).disabled).toBe(true);
    expect(take(wrapper).find('ion-spinner').exists()).toBe(true);
  });
});
