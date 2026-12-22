// Shared by the Ionic boot hooks (`ionic-labels`, `ionic-select-interface`, `ionic-select-text`).
// Ported from ERPlora hub `apps/web/src/lib/ionic-registry-hook.ts`.

/** Runs on the element class the instant before it is registered, never after. */
export type CustomElementPatch = (ctor: CustomElementConstructor) => void;

/** Holds, on the registry, the patches to apply per tag. */
const PATCHES = Symbol.for('erplora.ionic-registry.patches');
/** Marks the registry whose `define` we already wrapped. */
const WRAPPED = Symbol.for('erplora.ionic-registry.wrapped');

type PatchesByTag = Map<string, CustomElementPatch[]>;

/**
 * Applies `patch` to `tags` the moment each of them is registered.
 *
 * Returns the tags that were **already** registered when this was called, for the caller to patch itself: a bundle with
 * several entries may run `@ionic/vue` before the shell. A patch must therefore wrap a method Ionic looks up when it
 * calls it, never a lifecycle callback, which `customElements.define` captures.
 */
export function patchIonicOnDefine(
  tags: readonly string[],
  patch: CustomElementPatch,
): readonly string[] {
  const registry = globalThis.customElements;
  if (!registry) return []; // SSR / unit tests without a DOM: nothing to hook.

  const patches = ((registry as unknown as Record<symbol, PatchesByTag>)[PATCHES] ??= new Map());
  for (const tag of tags) {
    const forTag = patches.get(tag) ?? [];
    if (!forTag.includes(patch)) forTag.push(patch);
    patches.set(tag, forTag);
  }

  if (!Object.prototype.hasOwnProperty.call(registry, WRAPPED)) {
    Object.defineProperty(registry, WRAPPED, { value: true, enumerable: false });
    const original = registry.define.bind(registry);
    registry.define = (
      name: string,
      ctor: CustomElementConstructor,
      options?: ElementDefinitionOptions,
    ) => {
      for (const apply of patches.get(name) ?? []) {
        try {
          apply(ctor);
        } catch (error) {
          console.error(`[ionic-registry] patching <${name}> failed; registering it unpatched`, error);
        }
      }
      return original(name, ctor, options);
    };
  }

  return tags.filter((tag) => registry.get(tag));
}
