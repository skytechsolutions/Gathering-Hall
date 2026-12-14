"use client";

import React, { useEffect, useRef } from "react";

/**
 * Text inputs that only ever contain numbers. `type="number"` is not used on purpose: it shows
 * step arrows, accepts "e", "+" and "-", and keeps leading zeros such as "050000".
 * Both components take the usual input props, so `onChange` still reads `e.target.value`.
 */

type BaseProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "min" | "max">;

export function cleanNumber(raw: string, decimal = false): string {
  let value = raw.replace(decimal ? /[^0-9.]/g : /[^0-9]/g, "");
  if (decimal) {
    const [whole, ...rest] = value.split(".");
    value = rest.length ? `${whole}.${rest.join("")}` : whole;
    if (value.startsWith(".")) value = `0${value}`;
  }
  // "050000" -> "50000", while "0" and "0.5" stay as typed
  return value.replace(/^0+(?=\d)/, "");
}

export function cleanPhone(raw: string): string {
  const value = raw.replace(/[^0-9+\-\s()]/g, "");
  // "+" is only meaningful as the first character
  return value.charAt(0) + value.slice(1).replace(/\+/g, "");
}

/** Shows `message` through the browser's normal form validation (empty string = valid). */
function useValidity(message: string) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.setCustomValidity(message);
  }, [message]);
  return ref;
}

export function NumberInput({
  decimal = false,
  min,
  max,
  value,
  onChange,
  ...props
}: BaseProps & { decimal?: boolean; min?: number | string; max?: number | string }) {
  const text = value === undefined || value === null ? "" : String(value);
  const amount = Number(text);

  let problem = "";
  if (text !== "" && min !== undefined && amount < Number(min)) {
    problem = `Value must be ${Number(min).toLocaleString()} or more.`;
  } else if (text !== "" && max !== undefined && amount > Number(max)) {
    problem = `Value must be ${Number(max).toLocaleString()} or less.`;
  }
  const ref = useValidity(problem);

  return (
    <input
      {...props}
      ref={ref}
      type="text"
      inputMode={decimal ? "decimal" : "numeric"}
      value={value}
      onChange={(e) => {
        e.target.value = cleanNumber(e.target.value, decimal);
        onChange?.(e);
      }}
    />
  );
}

export function PhoneInput({ value, onChange, ...props }: BaseProps) {
  const text = String(value ?? "");

  let problem = "";
  if (text && text !== cleanPhone(text)) {
    problem = "A phone number can only contain digits.";
  } else if (text && text.replace(/\D/g, "").length < 7) {
    problem = "Enter at least 7 digits.";
  }
  const ref = useValidity(problem);

  return (
    <input
      maxLength={20}
      {...props}
      ref={ref}
      type="tel"
      inputMode="tel"
      value={value}
      onChange={(e) => {
        e.target.value = cleanPhone(e.target.value);
        onChange?.(e);
      }}
    />
  );
}
