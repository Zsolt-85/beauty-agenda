import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Playwright specs live under test/e2e and run in a real browser.
    exclude: [...configDefaults.exclude, "test/e2e/**"],
  },
});
