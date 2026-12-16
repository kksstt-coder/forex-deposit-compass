import { describe, expect, it } from "vitest";
import { isModuleLoadError } from "../lib/error-page";

describe("module loading recovery", () => {
  it.each([
    "Importing a module script failed.",
    "Failed to fetch dynamically imported module: /assets/charts.js",
    "error loading dynamically imported module",
    "Loading chunk 12 failed.",
    "Unable to preload CSS for /assets/charts.css",
  ])("recognizes %s as needing a fresh document", message => {
    expect(isModuleLoadError(new TypeError(message))).toBe(true);
  });

  it("keeps normal application errors on the existing retry path", () => {
    expect(isModuleLoadError(new Error("Unable to load your account."))).toBe(false);
    expect(isModuleLoadError(null)).toBe(false);
  });
});