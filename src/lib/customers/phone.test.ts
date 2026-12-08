import { describe, expect, it } from "vitest";
import { normalizePhoneNumber, toWhatsAppHref, validatePhoneNumber } from "@/lib/customers/phone";

describe("customer phone numbers", () => {
  it("normalizes separators for duplicate checks", () => {
    expect(normalizePhoneNumber("+92 (300) 123-4567")).toBe("923001234567");
    expect(normalizePhoneNumber("0300-1234567")).toBe("923001234567");
    expect(normalizePhoneNumber("3001234567")).toBe("923001234567");
    expect(normalizePhoneNumber("0092 300 1234567")).toBe("923001234567");
  });

  it("validates optional contact numbers", () => {
    expect(validatePhoneNumber("")).toBeNull();
    expect(validatePhoneNumber("+92 300 1234567")).toBeNull();
    expect(validatePhoneNumber("123")).toContain("7 to 15 digits");
    expect(validatePhoneNumber("1234567890123456")).toContain("7 to 15 digits");
  });

  it("creates WhatsApp contact links without punctuation", () => {
    expect(toWhatsAppHref("+92 (300) 123-4567")).toBe("https://wa.me/923001234567");
    expect(toWhatsAppHref("")).toBeNull();
  });
});
