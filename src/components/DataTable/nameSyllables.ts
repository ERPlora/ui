// The syllables of a table's names where a word of them does not fit beside the last column: a soft hyphen at each,
// from TeX's hyphenation patterns of the page's language, where any browser breaks the word with a hyphen. Left to the
// browser (`hyphens: auto`), a word breaks at its syllables only where it has the dictionary of the language, and at any
// letter where it has none, as in a Chrome without them.
import type { HyphenationFunctionSync, PatternsDefinition } from 'hyphen';
import { computed, type ComputedRef, inject, type InjectionKey, type Ref, shallowRef, watch } from 'vue';

import { shellLocale, type ShellLocale } from '../../shell/i18n';
import { useComponentLocale } from '../locale';

type Syllables = (text: string) => string;

/** Loaded only when a table needs them, one language at a time. */
const PATTERNS: Record<ShellLocale, () => Promise<{ default: PatternsDefinition }>> = {
  en: () => import('hyphen/patterns/en-us'),
  es: () => import('hyphen/patterns/es'),
};

const loaded = new Map<ShellLocale, Promise<Syllables>>();

async function load(locale: ShellLocale): Promise<Syllables> {
  const [{ default: hyphenator }, { default: patterns }] = await Promise.all([import('hyphen'), PATTERNS[locale]()]);
  const hyphenate = hyphenator(patterns) as HyphenationFunctionSync;
  return (text) => hyphenate(text);
}

/** The syllables of texts in `language` (a tag such as `es-ES`; one the shell does not speak, its fallback). */
export function syllablesOf(language: string): Promise<Syllables> {
  const locale = shellLocale(language);
  let syllables = loaded.get(locale);
  if (!syllables) {
    // A chunk that did not arrive (the connection dropped) is asked again by the next name that needs it.
    syllables = load(locale).catch((error: unknown) => {
      loaded.delete(locale);
      throw error;
    });
    loaded.set(locale, syllables);
  }
  return syllables;
}

/** Whether the table says a word of its names does not fit beside its last column. */
export const NAME_SYLLABLES: InjectionKey<Readonly<Ref<boolean>>> = Symbol('erplora.data-table.name-syllables');

/** The name `title` as its cell paints it: with its syllables marked while its table says a word does not fit, as it
 *  is until their patterns arrive, or if they never do. */
export function useNameSyllables(title: () => string): ComputedRef<string> {
  const breaks = inject(NAME_SYLLABLES, null);
  const language = useComponentLocale();
  const marks = shallowRef<{ locale: ShellLocale; syllables: Syllables } | null>(null);
  const wanted = computed(() => (breaks?.value ? shellLocale(language.value) : null));
  watch(
    wanted,
    (locale, _before, onCleanup) => {
      if (!locale || marks.value?.locale === locale) return;
      let stale = false;
      onCleanup(() => (stale = true));
      syllablesOf(locale).then(
        (syllables) => {
          if (!stale) marks.value = { locale, syllables };
        },
        // Without its patterns the name stays as it is, broken where the browser can.
        () => undefined,
      );
    },
    { immediate: true },
  );
  return computed(() => (wanted.value && marks.value?.locale === wanted.value ? marks.value.syllables(title()) : title()));
}
