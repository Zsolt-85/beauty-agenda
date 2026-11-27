import { describe, expect, it } from "vitest";
import { normalizePhone } from "../src/lib/phone";

describe("normalizePhone", () => {
  it("normalizes a local Romanian mobile number", () => {
    expect(normalizePhone("0770 441 923")).toBe("+40770441923");
  });

  it("accepts an already international number", () => {
    expect(normalizePhone("+40 770 441 923")).toBe("+40770441923");
  });

  it("accepts the 00 international prefix", () => {
    expect(normalizePhone("0040 770 441 923")).toBe("+40770441923");
  });

  it("ignores dashes, dots and parentheses", () => {
    expect(normalizePhone("(0770) 441.923")).toBe("+40770441923");
    expect(normalizePhone("+40-770-441-923")).toBe("+40770441923");
    expect(normalizePhone("0040.770.441.923")).toBe("+40770441923");
  });

  it("rejects values that are not Romanian mobile numbers", () => {
    expect(normalizePhone("123")).toBeNull();
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone("   ")).toBeNull();
    expect(normalizePhone("+40 21 123 4567")).toBeNull();
    expect(normalizePhone("077044192")).toBeNull();
    expect(normalizePhone("07704419234")).toBeNull();
    expect(normalizePhone("call me")).toBeNull();
  });
});
