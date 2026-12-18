import { computed, ref, watch } from 'vue';

import { pagerState, sameRecords } from './model';
import { useControlled } from './useControlled';

const DEFAULT_PAGE_SIZE = 10;

export interface PaginationSource<T extends object> {
  serverSide: () => boolean;
  /** The `rows` prop. Server mode: the page, or the window, the parent handed over. */
  rows: () => readonly T[];
  /** Client mode: every row left after the search, the column filters and the sort. */
  clientRows: () => readonly T[];
  /** Server mode: records of the whole query. */
  total: () => number;
  /** The parent's page, 0-based: the one shown in server mode, one to apply in client mode; `undefined` = none. */
  page: () => number | undefined;
  /** Likewise, the parent's page size. */
  pageSize: () => number | undefined;
  /** Rows grow from the first one at the end of the scroll (a phone) instead of paging. */
  windowed: () => boolean;
  keyOf: (row: T) => string;
  /** The parent hears of another page or another page size (server mode: it is asked for them), or is asked for a
   *  longer window. */
  askPage: (page: number) => void;
  askPageSize: (size: number) => void;
  askMore: () => void;
}

/** The rows on screen: the table's own page and page size (client mode, with the parent's applied as they change)
 *  or the parent's (server mode), and the rows a windowed table has grown to. */
function pagesShown<T extends object>(source: PaginationSource<T>) {
  const { value: clientPage, set: setClientPage } = useControlled(source.page, 0, source.askPage);
  const { value: clientPageSize, set: setClientPageSize } = useControlled(source.pageSize, DEFAULT_PAGE_SIZE, source.askPageSize);
  /** Rows the end of the scroll has accumulated while windowed (0 = one page). */
  const mobileShown = ref(0);
  const pageSizeNow = computed(() => (source.serverSide() ? (source.pageSize() ?? DEFAULT_PAGE_SIZE) : clientPageSize.value));
  const pager = computed(() =>
    pagerState({
      serverSide: source.serverSide(),
      rows: source.serverSide() ? source.rows() : source.clientRows(),
      total: source.total(),
      page: source.serverSide() ? (source.page() ?? 0) : clientPage.value,
      pageSize: pageSizeNow.value,
      isMobile: source.windowed(),
      mobileShown: mobileShown.value,
    }),
  );
  return { clientPage, setClientPage, setClientPageSize, mobileShown, pageSizeNow, pager };
}

/** Another page, another page size and more rows at the end of the scroll, and what new rows or crossing the
 *  phone breakpoint do to the rows on screen. */
function pageMoves<T extends object>(source: PaginationSource<T>, shown: ReturnType<typeof pagesShown<T>>) {
  const { clientPage, setClientPage, setClientPageSize, mobileShown, pageSizeNow, pager } = shown;
  watch(source.rows, (now, before) => {
    // A new result set starts at one page; the same records refreshed keep the window.
    if (!source.serverSide() && mobileShown.value !== 0 && !sameRecords(before, now, source.keyOf)) mobileShown.value = 0;
  });
  // A server window is the parent's: a phone counts from row 1 and a desk shows one page, so
  // crossing the breakpoint asks for the first page again unless the window already is just that.
  watch(source.windowed, () => {
    if (source.serverSide() && ((source.page() ?? 0) !== 0 || source.rows().length > pageSizeNow.value)) source.askPage(0);
  });

  function goTo(page: number): void {
    if (source.serverSide()) source.askPage(page);
    else setClientPage(page);
  }
  function setPageSize(size: number): void {
    if (source.serverSide()) {
      source.askPageSize(size);
      return;
    }
    setClientPageSize(size);
    clientPage.value = 0;
    mobileShown.value = 0;
  }
  function loadMore(): void {
    if (source.serverSide()) source.askMore();
    else mobileShown.value = Math.min((mobileShown.value || pageSizeNow.value) + pageSizeNow.value, pager.value.count);
  }
  return { goTo, setPageSize, loadMore };
}

/** Server mode: a page emptied by changes elsewhere (its rows deleted on another device), or already past the end when
 *  the table opens (an old address), asks for the last page that has rows. A list emptied entirely stays put. */
function stepBackWhenEmptied<T extends object>(source: PaginationSource<T>, pageSize: () => number): void {
  const lastWithRows = computed(() => {
    const total = source.total();
    const emptied = source.serverSide() && source.rows().length === 0 && total > 0 && (source.page() ?? 0) * pageSize() >= total;
    return emptied ? Math.ceil(total / pageSize()) - 1 : undefined;
  });
  watch(
    lastWithRows,
    (last) => {
      if (last !== undefined) source.askPage(last);
    },
    { immediate: true },
  );
}

/** The table's pages: the numbered pager of a desk list, the window of rows that grows at the end of the scroll on a
 *  phone, and the way back from a server page left empty. */
export function usePagination<T extends object>(source: PaginationSource<T>) {
  const shown = pagesShown(source);
  const { clientPage, mobileShown, pageSizeNow, pager } = shown;
  stepBackWhenEmptied(source, () => pageSizeNow.value);
  return { clientPage, mobileShown, pageSizeNow, pager, ...pageMoves(source, shown) };
}
