import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { type Component, defineComponent, h, nextTick, ref, type Ref, shallowReactive, shallowRef } from "vue";
import { createTestClient, flush } from "./__tests__/live-harness";
import { LIVE_CLIENT_KEY, type LiveClient } from "./live-client";
import { MAX_SUBSCRIPTIONS } from "./subscriptions";
import { RELEASE_GRACE_MS, useLive } from "./use-live";

// Ionic's router outlet keeps every screen it opened mounted, hidden, under the one on view, and fires its view hooks
// on each screen's own component only, never on the components inside it. This stand-in renders its screens and fires
// the hooks the same way, with Ionic's own hook functions, so a test walks screens as a person does.

type Hook = "onIonViewWillEnter" | "onIonViewDidLeave";

interface Screen {
  key: string;
  component: Component;
  instance: Ref<Record<string, unknown> | null>;
}

function fire(screen: Screen | undefined, hook: Hook): void {
  const hooks = screen?.instance.value?.[hook] as Array<() => void> | undefined;
  for (const run of hooks ?? []) run();
}

function createOutlet() {
  const screens = shallowReactive<Screen[]>([]);
  let opened = 0;
  // Named as Ionic names its outlet: what useLive looks for above a page.
  const Outlet = defineComponent(function IonRouterOutlet() {
    return () => h("div", screens.map((screen) => h(screen.component, { key: screen.key, ref: screen.instance })));
  });
  /** Opens `component` over the screen on view, which stays mounted under it. */
  async function open(component: Component): Promise<void> {
    const leaving = screens.at(-1);
    const entering: Screen = { key: `screen-${++opened}`, component, instance: ref(null) };
    screens.push(entering);
    await nextTick();
    fire(entering, "onIonViewWillEnter");
    fire(leaving, "onIonViewDidLeave");
  }
  /** Goes back: the screen on view closes and the one under it comes back. */
  async function back(): Promise<void> {
    const leaving = screens.at(-1);
    fire(screens.at(-2), "onIonViewWillEnter");
    fire(leaving, "onIonViewDidLeave");
    screens.pop();
    await nextTick();
  }
  return { Outlet, open, back };
}

/** A widget inside a screen, showing the live data of `search`. */
function widget(search: string): Component {
  return defineComponent(() => {
    useLive("test.item.list", { search });
    return () => h("section");
  });
}

/** A screen named `name` that reads its own live data and shows `widgets` widgets, each reading theirs. */
function screen(name: string, widgets: number): Component {
  const parts = Array.from({ length: widgets }, (_, i) => widget(`${name}-${i}`));
  return defineComponent(() => {
    useLive("test.item.list", { search: name });
    return () => h("main", parts.map((part) => h(part)));
  });
}

const searchesOf = (name: string, widgets: number): string[] => [name, ...Array.from({ length: widgets }, (_, i) => `${name}-${i}`)];

/** The Hub's shell around the outlet, with live data of its own that every screen shares. */
function mountShell(client: LiveClient, Outlet: Component) {
  const Shell = defineComponent(() => {
    useLive("test.item.list", { search: "shell" });
    return () => h(Outlet);
  });
  return mount(Shell, { global: { provide: { [LIVE_CLIENT_KEY as symbol]: client } } });
}

/** What the page asks the server to follow now. */
const followed = (client: LiveClient): string[] =>
  client.stream
    .subscriptions("test.item.list")
    .map((sub) => (sub.params as { search: string }).search)
    .sort();

describe("useLive: screens kept under the one on view", () => {
  it("follows only the screen on view and the shell, however many screens the person walks through", async () => {
    const t = createTestClient();
    const { Outlet, open } = createOutlet();
    mountShell(t.client, Outlet);
    const screens = 12;
    const widgets = 4;
    expect(screens * (widgets + 1)).toBeGreaterThan(MAX_SUBSCRIPTIONS);

    for (let n = 0; n < screens; n++) {
      await open(screen(`screen${n}`, widgets));
      await t.clock.advance(RELEASE_GRACE_MS);
      expect(followed(t.client)).toEqual(["shell", ...searchesOf(`screen${n}`, widgets)].sort());
    }
  });

  it("follows a screen again when the person comes back to it, and lets go of the one closed", async () => {
    const t = createTestClient();
    const { Outlet, open, back } = createOutlet();
    mountShell(t.client, Outlet);
    await open(screen("home", 3));
    await open(screen("till", 2));
    await t.clock.advance(RELEASE_GRACE_MS);
    expect(followed(t.client)).toEqual(["shell", ...searchesOf("till", 2)].sort());

    await back();
    expect(followed(t.client)).toEqual(["shell", ...searchesOf("home", 3), ...searchesOf("till", 2)].sort());
    await t.clock.advance(RELEASE_GRACE_MS);
    expect(followed(t.client)).toEqual(["shell", ...searchesOf("home", 3)].sort());
  });

  it("keeps a widget that appears on a hidden screen waiting until the screen is on view again", async () => {
    const t = createTestClient();
    const { Outlet, open, back } = createOutlet();
    const late = shallowRef(false);
    const lateWidget = widget("home-late");
    const Home = defineComponent(() => {
      useLive("test.item.list", { search: "home" });
      return () => h("main", late.value ? [h(lateWidget)] : []);
    });
    mountShell(t.client, Outlet);
    await open(Home);
    await open(screen("till", 1));
    await t.clock.advance(RELEASE_GRACE_MS);

    late.value = true;
    await flush();
    expect(followed(t.client)).toEqual(["shell", ...searchesOf("till", 1)].sort());

    await back();
    expect(followed(t.client)).toEqual(["home", "home-late", "shell", ...searchesOf("till", 1)].sort());
  });

  it("does not follow again a widget gone from its screen when the screen comes back", async () => {
    const t = createTestClient();
    const { Outlet, open, back } = createOutlet();
    const shown = shallowRef(true);
    const goneWidget = widget("home-gone");
    const Home = defineComponent(() => {
      useLive("test.item.list", { search: "home" });
      return () => h("main", shown.value ? [h(goneWidget)] : []);
    });
    mountShell(t.client, Outlet);
    await open(Home);
    shown.value = false;
    await flush();
    await t.clock.advance(RELEASE_GRACE_MS);
    await open(screen("till", 1));
    await back();
    await t.clock.advance(RELEASE_GRACE_MS);
    expect(followed(t.client)).toEqual(["home", "shell"]);
  });
});
