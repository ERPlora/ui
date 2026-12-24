/**
 * When the Ionic page a component sits in leaves the view and comes back.
 *
 * Ionic's router outlet keeps every page it opened mounted, hidden, under the one on view, and fires its view hooks
 * (`ionViewWillEnter`, `ionViewDidLeave`) only on the component it renders for the page, never on the components inside
 * it. `followPage` finds that page component from any component within it and tells each follower, so a widget of the
 * Home hears that the Home left as the Home itself does. Outside a router outlet it is the component's own view hooks.
 */
import { onIonViewDidLeave, onIonViewWillEnter } from "@ionic/vue";
import { type ComponentInternalInstance, getCurrentInstance, onScopeDispose } from "vue";

export interface PageFollower {
  leave(): void;
  enter(): void;
}

export interface PageView {
  /** False from the page's `ionViewDidLeave` until its next `ionViewWillEnter`. */
  readonly onView: boolean;
  /** Stops telling the follower. */
  stop(): void;
}

interface Page {
  onView: boolean;
  followers: Set<PageFollower>;
}

const OUTLET = "IonRouterOutlet";
const pages = new WeakMap<ComponentInternalInstance, Page>();

/** The component the router outlet renders for the page `instance` is in; `instance` itself outside an outlet. */
function pageComponentOf(instance: ComponentInternalInstance): ComponentInternalInstance {
  for (let current: ComponentInternalInstance | null = instance; current; current = current.parent) {
    if ((current.parent?.type as { name?: string } | undefined)?.name === OUTLET) return current;
  }
  return instance;
}

function pageOf(component: ComponentInternalInstance): Page {
  const known = pages.get(component);
  if (known) return known;
  const page: Page = { onView: true, followers: new Set() };
  onIonViewDidLeave(() => {
    page.onView = false;
    for (const follower of [...page.followers]) follower.leave();
  }, component);
  onIonViewWillEnter(() => {
    page.onView = true;
    for (const follower of [...page.followers]) follower.enter();
  }, component);
  pages.set(component, page);
  return page;
}

export function followPage(instance: ComponentInternalInstance, follower: PageFollower): PageView {
  const page = pageOf(pageComponentOf(instance));
  page.followers.add(follower);
  return {
    get onView() {
      return page.onView;
    },
    stop: () => void page.followers.delete(follower),
  };
}

/** Calls `back` each time the Ionic page the calling component is in comes back on view after leaving it, never as it
 *  first enters: a panel of the Home starts its visit again when the Home does. Outside a component, nothing. */
export function onPageReturn(back: () => void): void {
  const instance = getCurrentInstance();
  if (!instance) return;
  let left = false;
  const page = followPage(instance, {
    leave: () => (left = true),
    enter: () => {
      if (!left) return;
      left = false;
      back();
    },
  });
  onScopeDispose(page.stop);
}
