import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";
import { type ComponentInternalInstance, defineComponent, getCurrentInstance, h, ref, type Ref } from "vue";
import { followPage, onPageReturn, type PageView } from "./page-on-view";

// Ionic fires its view hooks on the component its router outlet renders for a screen, reading them from that
// component's public instance; the tests fire them the same way, with Ionic's own hook functions.

type Hook = "onIonViewWillEnter" | "onIonViewDidLeave";

function fire(instance: Ref<Record<string, unknown> | null>, hook: Hook): void {
  for (const run of (instance.value?.[hook] as Array<() => void> | undefined) ?? []) run();
}

/** A component that follows its page, telling `seen` what it hears; `view` is what `followPage` gave it. */
function follower(seen: string[], name: string, box: { view?: PageView } = {}) {
  return defineComponent(() => {
    box.view = followPage(getCurrentInstance() as ComponentInternalInstance, {
      leave: () => seen.push(`${name} leave`),
      enter: () => seen.push(`${name} enter`),
    });
    return () => h("span");
  });
}

/** A screen as Ionic's outlet renders it, with `inside` deep within it; `instance` is the screen's public instance. */
function mountScreen(inside: ReturnType<typeof follower>[]) {
  const instance = ref<Record<string, unknown> | null>(null);
  const Panel = defineComponent(() => () => h("div", inside.map((child) => h(child))));
  const Screen = defineComponent(() => () => h("main", [h(Panel)]));
  // Named as Ionic names its outlet: what `followPage` looks for above a page.
  const Outlet = defineComponent(function IonRouterOutlet() {
    return () => h(Screen, { ref: instance });
  });
  const wrapper = mount(Outlet);
  return { wrapper, instance };
}

describe("followPage", () => {
  it("tells a component deep inside a screen when the screen leaves the view and when it comes back", () => {
    const seen: string[] = [];
    const box: { view?: PageView } = {};
    const { instance } = mountScreen([follower(seen, "widget", box)]);
    expect(box.view?.onView).toBe(true);

    fire(instance, "onIonViewDidLeave");
    expect(seen).toEqual(["widget leave"]);
    expect(box.view?.onView).toBe(false);

    fire(instance, "onIonViewWillEnter");
    expect(seen).toEqual(["widget leave", "widget enter"]);
    expect(box.view?.onView).toBe(true);
  });

  it("hooks once into the screen, however many components inside it follow it", () => {
    const seen: string[] = [];
    const { instance } = mountScreen([follower(seen, "a"), follower(seen, "b"), follower(seen, "c")]);
    expect(instance.value?.onIonViewDidLeave).toHaveLength(1);
    expect(instance.value?.onIonViewWillEnter).toHaveLength(1);
    fire(instance, "onIonViewDidLeave");
    expect(seen).toEqual(["a leave", "b leave", "c leave"]);
  });

  it("says nothing more to a component that stopped following", () => {
    const seen: string[] = [];
    const box: { view?: PageView } = {};
    const { instance } = mountScreen([follower(seen, "widget", box), follower(seen, "other")]);
    box.view?.stop();
    fire(instance, "onIonViewDidLeave");
    expect(seen).toEqual(["other leave"]);
  });

  it("is the screen's own view hooks for the screen itself", () => {
    const seen: string[] = [];
    const instance = ref<Record<string, unknown> | null>(null);
    const Outlet = defineComponent(function IonRouterOutlet() {
      return () => h(follower(seen, "screen"), { ref: instance });
    });
    mount(Outlet);
    fire(instance, "onIonViewDidLeave");
    expect(seen).toEqual(["screen leave"]);
  });

  it("outside a router outlet, is the component's own view hooks", () => {
    const seen: string[] = [];
    const instance = ref<Record<string, unknown> | null>(null);
    const Parent = defineComponent(() => () => h(follower(seen, "alone"), { ref: instance }));
    mount(Parent);
    fire(instance, "onIonViewDidLeave");
    fire(instance, "onIonViewWillEnter");
    expect(seen).toEqual(["alone leave", "alone enter"]);
  });
});

describe("onPageReturn", () => {
  /** A component deep inside a screen that counts each time its screen comes back on view. */
  function returner(returns: { count: number }) {
    return defineComponent(() => {
      onPageReturn(() => returns.count++);
      return () => h("span");
    });
  }

  it("calls back only when the screen comes back after leaving, never as it first enters", () => {
    const returns = { count: 0 };
    const { instance } = mountScreen([returner(returns)]);
    fire(instance, "onIonViewWillEnter");
    expect(returns.count).toBe(0);

    fire(instance, "onIonViewDidLeave");
    expect(returns.count).toBe(0);
    fire(instance, "onIonViewWillEnter");
    fire(instance, "onIonViewWillEnter");
    expect(returns.count).toBe(1);

    fire(instance, "onIonViewDidLeave");
    fire(instance, "onIonViewWillEnter");
    expect(returns.count).toBe(2);
  });

  it("stops calling back once the component is gone", () => {
    const returns = { count: 0 };
    const shown = ref(true);
    const instance = ref<Record<string, unknown> | null>(null);
    const Inside = returner(returns);
    const Screen = defineComponent(() => () => h("main", shown.value ? [h(Inside)] : []));
    const Outlet = defineComponent(function IonRouterOutlet() {
      return () => h(Screen, { ref: instance });
    });
    const wrapper = mount(Outlet);
    shown.value = false;
    return wrapper.vm.$nextTick().then(() => {
      fire(instance, "onIonViewDidLeave");
      fire(instance, "onIonViewWillEnter");
      expect(returns.count).toBe(0);
    });
  });

  it("does nothing outside a component", () => {
    expect(() => onPageReturn(() => undefined)).not.toThrow();
  });
});
