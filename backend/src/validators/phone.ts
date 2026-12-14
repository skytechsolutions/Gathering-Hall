import { z } from "zod";

/** Digits with an optional leading "+"; spaces, dashes and brackets are allowed. No letters. */
const PHONE_PATTERN = /^\+?[0-9\s\-()]*$/;
export const PHONE_MESSAGE = "Phone number can only contain digits.";

export function phoneText(max = 20) {
  return z.string().trim().max(max).regex(PHONE_PATTERN, PHONE_MESSAGE);
}

export function requiredPhone(max = 20) {
  return phoneText(max).refine((v) => v.replace(/\D/g, "").length >= 7, "Phone number must have at least 7 digits.");
}
