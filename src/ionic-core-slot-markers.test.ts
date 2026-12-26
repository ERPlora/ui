// Ionic's `scoped` components (`ion-buttons`, `ion-header`, `ion-footer`, `ion-label`) move their children into place
// and leave, where each child came from, an empty text node that points to it. When Vue takes a child out, Ionic alone
// removes the child but keeps that text node in the bar, still pointing to it: every button that leaves a bar that stays
// on screen (a screen kept under the next one, a button behind a `v-if`) stays in memory with its icon, its listeners and
// its Vue component, for as long as the page lives. The patch removes the text node with the child.
import { IonButton, IonButtons } from '@ionic/vue';
import { mount } from '@vue/test-utils';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';

const rawChildNodes = Object.getOwnPropertyDescriptor(Node.prototype, 'childNodes')!.get!;
const rawParentNode = Object.getOwnPropertyDescriptor(Node.prototype, 'parentNode')!.get!;

// A browser's `remove()` takes the node out without asking its parent; happy-dom's calls the parent's `removeChild`,
// which Ionic replaces on a `scoped` host with one that calls `remove()`, and the two would call each other forever.
const happyRemove = { element: Element.prototype.remove, text: CharacterData.prototype.remove };
function removeAsABrowserDoes(this: ChildNode): void {
  const parent = rawParentNode.call(this) as Node | null;
  if (parent) Node.prototype.removeChild.call(parent, this);
}
beforeAll(() => {
  Element.prototype.remove = removeAsABrowserDoes;
  CharacterData.prototype.remove = removeAsABrowserDoes;
});
afterAll(() => {
  Element.prototype.remove = happyRemove.element;
  CharacterData.prototype.remove = happyRemove.text;
});

/** Every node inside `root`, as the browser keeps them, without the view Ionic gives of a `scoped` host. */
function allNodes(root: Node): Node[] {
  const found: Node[] = [];
  for (const child of rawChildNodes.call(root) as NodeListOf<Node>) found.push(child, ...allNodes(child));
  return found;
}

/** The nodes that a node still in the page keeps pointing to although they left it. */
function keptAfterLeaving(root: Node): Node[] {
  return allNodes(root)
    .map((node) => (node as Node & { 's-nr'?: Node })['s-nr'])
    .filter((target): target is Node => target !== undefined && !target.isConnected);
}

const shown = ref(true);
const Bar = defineComponent({
  setup: () => () =>
    h(IonButtons, { slot: 'end' }, () => [
      h(IonButton, { 'aria-label': 'Chat' }, () => 'C'),
      shown.value ? h(IonButton, { 'aria-label': 'Help' }, () => '?') : null,
    ]),
});

afterEach(() => {
  document.body.innerHTML = '';
  shown.value = true;
});

async function settled(): Promise<void> {
  await nextTick();
  await new Promise((done) => setTimeout(done, 20));
}

describe('a button that leaves a bar of Ionic', () => {
  it('is not kept by the bar, however many times it comes and goes', async () => {
    const bar = mount(Bar, { attachTo: document.body });
    await settled();
    for (let turn = 0; turn < 5; turn += 1) {
      shown.value = false;
      await settled();
      shown.value = true;
      await settled();
    }
    shown.value = false;
    await settled();
    const host = bar.element as Node;
    expect(document.querySelectorAll('ion-button')).toHaveLength(1);
    expect(keptAfterLeaving(host)).toEqual([]);
    bar.unmount();
  });
});
