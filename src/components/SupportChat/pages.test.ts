import { describe, expect, it } from 'vitest';

import * as components from '../index';
import { type SupportChatThread, withEarlier, withNewest, withSent } from './pages';
import type { SupportChatMessage } from './types';

const message = (id: string): SupportChatMessage => ({
  id,
  author: 'customer',
  author_name: 'Ana',
  text: id,
  created_at: '2026-12-02T10:00:00Z',
  attachments: [],
});
const page = (ids: string, has_more = false) => ({ messages: [...ids].map(message), has_more });
const thread = (ids: string, hasMore = false): SupportChatThread<SupportChatMessage> => ({ messages: [...ids].map(message), hasMore });

describe('the pages of a support conversation', () => {
  it('are joined with what @erplora/ui/components exports', () => {
    expect(components).toMatchObject({ withEarlier, withNewest, withSent });
  });

  it('the newest page takes the place of what it repeats, and the earlier messages already read back stay', () => {
    expect(withNewest(thread(''), page('ab', true))).toEqual(thread('ab', true));
    expect(withNewest(thread('abcd'), page('cde', true))).toEqual(thread('abcde'));
  });

  it('a newest page that starts where the thread does says whether there are earlier ones', () => {
    expect(withNewest(thread('ab', true), page('abc'))).toEqual(thread('abc'));
    expect(withNewest(thread('ab'), page('abc', true))).toEqual(thread('abc', true));
  });

  it('a newest page that repeats nothing starts over: never a gap in the middle', () => {
    expect(withNewest(thread('ab'), page('yz', true))).toEqual(thread('yz', true));
  });

  it('the page before the first message goes before it', () => {
    expect(withEarlier(thread('cd', true), page('ab'), 'c')).toEqual(thread('abcd'));
    expect(withEarlier(thread('cd', true), page('ab', true), 'c')).toEqual(thread('abcd', true));
  });

  it('an earlier page that arrives once the thread starts at another message is dropped', () => {
    expect(withEarlier(thread('yz', true), page('ab'), 'c')).toEqual(thread('yz', true));
  });

  it('a message just sent goes at the end, unless the newest page already brought it', () => {
    expect(withSent(thread('a', true), message('b'))).toEqual(thread('ab', true));
    expect(withSent(thread('ab'), message('b'))).toEqual(thread('ab'));
  });
});
