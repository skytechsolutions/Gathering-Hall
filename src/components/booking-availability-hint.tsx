"use client";

import { useEffect, useState } from "react";

type Props = {
  date: string;
  shift: string;
  excludeBookingId?: string;
};

type Result = {
  status: "AVAILABLE" | "HOLD" | "CONFIRMED";
  bookingNumber?: string;
};

export function BookingAvailabilityHint({ date, shift, excludeBookingId }: Props) {
  const [result, setResult] = useState<{
    key: string;
    message: string;
    tone: "available" | "busy" | "error";
  } | null>(null);
  const key = `${date}|${shift}|${excludeBookingId ?? ""}`;

  useEffect(() => {
    if (!date || (shift !== "DAY" && shift !== "NIGHT")) {
      return;
    }

    const controller = new AbortController();
    const query = new URLSearchParams({ date, shift });
    if (excludeBookingId) query.set("excludeBookingId", excludeBookingId);

    fetch(`/api/bookings/availability?${query}`, { signal: controller.signal })
      .then(async (response) => {
        const result = await response.json() as Result & { error?: string };
        if (!response.ok) throw new Error(result.error ?? "Could not check availability.");
        return result;
      })
      .then((result) => {
        if (result.status === "AVAILABLE") {
          setResult({ key, message: "This date and shift are available.", tone: "available" });
        } else {
          setResult({
            key,
            message: `This slot is ${result.status === "HOLD" ? "on hold" : "confirmed"}${result.bookingNumber ? ` (${result.bookingNumber})` : ""}.`,
            tone: "busy",
          });
        }
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setResult({
          key,
          message: error instanceof Error ? error.message : "Could not check availability.",
          tone: "error",
        });
      });

    return () => controller.abort();
  }, [date, shift, excludeBookingId, key]);

  if (!date || (shift !== "DAY" && shift !== "NIGHT")) return null;
  const currentResult = result?.key === key ? result : null;
  const message = currentResult?.message ?? "Checking availability…";

  const colors = {
    neutral: "text-mute",
    available: "text-success-deep",
    busy: "text-error",
    error: "text-error",
  };

  return <p aria-live="polite" className={`mt-2 text-xs ${colors[currentResult?.tone ?? "neutral"]}`}>{message}</p>;
}
