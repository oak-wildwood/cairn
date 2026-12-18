// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_BLENDED_STYLE, loadBlendedStyle, saveBlendedStyle } from "./blendedStyle";

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("blended style preference", () => {
  it("defaults to tide", () => {
    expect(DEFAULT_BLENDED_STYLE).toBe("tide");
    expect(loadBlendedStyle()).toBe("tide");
  });

  it("remembers a choice", () => {
    saveBlendedStyle("constellation");
    expect(loadBlendedStyle()).toBe("constellation");
    saveBlendedStyle("tide");
    expect(loadBlendedStyle()).toBe("tide");
  });

  it("reads a choice saved by an earlier visit under its own key, apart from the map's", () => {
    localStorage.setItem("cairn.blended-style.v1", "constellation");
    expect(loadBlendedStyle()).toBe("constellation");
    saveBlendedStyle("tide");
    expect(localStorage.getItem("cairn.map.v1")).toBeNull();
  });

  it("ignores a saved value that isn't a style", () => {
    localStorage.setItem("cairn.blended-style.v1", "eclipse");
    expect(loadBlendedStyle()).toBe("tide");
  });

  it("falls back to the default when storage can't be read, and doesn't throw on save", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(loadBlendedStyle()).toBe("tide");
    expect(() => saveBlendedStyle("constellation")).not.toThrow();
  });
});
