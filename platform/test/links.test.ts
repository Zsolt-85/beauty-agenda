import { describe, expect, it } from "vitest";
import {
  localeHref,
  publicNavParams,
  signedNavParams,
} from "../src/lib/links";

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

describe("bottom-nav parameter scoping", () => {
  const params = {
    token: "signed-abc",
    booking: "booking-42",
    category: "massage",
    city: "Oradea",
  };

  it("lets public tabs carry locale and safe filters only", () => {
    expect(publicNavParams(params)).toEqual({
      category: "massage",
      city: "Oradea",
    });
    expect(localeHref("/", "en", publicNavParams(params))).toBe(
      "/?category=massage&city=Oradea&locale=en",
    );
  });

  it("lets the bookings tab carry a signed token only", () => {
    expect(signedNavParams(params)).toEqual({ token: "signed-abc" });
    expect(localeHref("/my", "en", signedNavParams(params))).toBe(
      "/my?token=signed-abc&locale=en",
    );
  });
});
