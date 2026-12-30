// A window of the page (an Ionic modal, such as a form) sits on a layer above the docked panel, and Ionic sends the
// focus back to it: the person could not ask the assistant about the form without closing it. While the panel is
// docked, each window of the page is marked: the panel's style leaves it the panel's width, and Ionic's own class lets
// the focus go to the panel. A class set with `classList`: bound with `:class`, Vue rewrites the attribute and drops the
// classes Ionic sets. The assistant's own windows (its card, its report) stay over everything.
import { onBeforeUnmount, type Ref, watch } from 'vue';

const BESIDE = 'ep-beside-assistant';
const FREE_FOCUS = 'ion-disable-focus-trap';
const OWN = '[data-testid^="assistant-"]';

type Modal = Element & { focusTrap?: boolean };

function mark(modal: Element): void {
  if (!modal.matches(OWN)) modal.classList.add(BESIDE, FREE_FOCUS);
}

/** Ionic sets the same class itself on a window that never traps the focus: that one keeps it. */
function unmark(modal: Modal): void {
  if (!modal.classList.contains(BESIDE)) return;
  modal.classList.remove(BESIDE);
  if (modal.focusTrap !== false) modal.classList.remove(FREE_FOCUS);
}

const onPresent = (event: Event): void => {
  if (event.target instanceof Element) mark(event.target);
};

export function useWindowsBesidePanel(docked: Ref<boolean>): void {
  const follow = (on: boolean): void => {
    for (const modal of document.querySelectorAll('ion-modal')) (on ? mark : unmark)(modal);
    if (on) document.addEventListener('ionModalWillPresent', onPresent);
    else document.removeEventListener('ionModalWillPresent', onPresent);
  };
  watch(docked, follow, { immediate: true });
  onBeforeUnmount(() => follow(false));
}
