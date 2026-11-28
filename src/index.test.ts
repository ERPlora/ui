import { describe, expect, it } from "vitest";
import * as components from "./components";
import AssistantButton from "./components/Assistant/AssistantButton.vue";
import AssistantMarkdown from "./components/Assistant/AssistantMarkdown.vue";
import AssistantPanel from "./components/Assistant/AssistantPanel.vue";
import EmptyState from "./components/EmptyState/EmptyState.vue";
import InlineFeedback from "./components/InlineFeedback/InlineFeedback.vue";
import { useOnline } from "./components/online";
import { EmptyState as RootEmptyState, InlineFeedback as RootInlineFeedback, VERSION } from "./index";
import pkg from "../package.json";

describe("index", () => {
  it("exports the package version", () => {
    expect(VERSION).toBe("0.1.0");
  });

  it("re-exports the Vue components from the root entry", () => {
    expect(RootInlineFeedback).toBe(InlineFeedback);
    expect(RootEmptyState).toBe(EmptyState);
  });
});

describe("@erplora/ui/components", () => {
  it("is a package entry point", () => {
    expect(pkg.exports["./components"]).toBe("./src/components/index.ts");
  });

  it("carries InlineFeedback and EmptyState", () => {
    expect(components.InlineFeedback).toBe(InlineFeedback);
    expect(components.EmptyState).toBe(EmptyState);
  });

  it("carries the assistant's chat, for the Hub and the SaaS alike", () => {
    expect(components.AssistantPanel).toBe(AssistantPanel);
    expect(components.AssistantButton).toBe(AssistantButton);
    for (const name of [
      "configureAssistant",
      "useAssistant",
      "createAssistant",
      "installAssistant",
      "forgetAssistant",
      "useDictation",
      "assistantMessages",
      "fieldText",
      "fieldLines",
      "ASSISTANT_ICONS",
      "browserVoice",
      "formatMoney",
      "formatQuantity",
    ]) {
      expect(components, name).toHaveProperty(name);
    }
  });

  it("carries the markdown the assistant paints, for other texts such as the in-app help", () => {
    expect(components.AssistantMarkdown).toBe(AssistantMarkdown);
  });

  it("carries whether the device has a network link, for a screen that warns as soon as it is lost", () => {
    expect(components.useOnline).toBe(useOnline);
  });
});
