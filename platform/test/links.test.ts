import { describe, expect, it } from "vitest";
import { localeHref } from "../src/lib/links";

describe("localeHref", () => {
  it("separates the locale with & when the path already has a query", () => {
    expect(localeHref("/p/restore-by-maya?booking=abc", "en")).toBe(
      "/p/restore-by-maya?booking=abc&locale=en",
    );
  });

  it("keeps explicit params and the locale on a query-free path", () => {
    expect(localeHref("/my", "hu", { token: "a b" })).toBe(
      "/my?token=a+b&locale=hu",
    );
  });
});
