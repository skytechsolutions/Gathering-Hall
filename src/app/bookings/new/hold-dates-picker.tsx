"use client";

import { useState } from "react";
import { BookingAvailabilityHint } from "@/components/booking-availability-hint";

const inputClass = "w-full rounded-2xl border border-hairline px-3 py-2.5 text-sm text-ink outline-none transition focus:border-ink";
const smallLabelClass = "mb-1 block text-xs font-semibold text-mute";

// A Hold only needs the date(s) being tentatively reserved — up to 3, since
// a customer often wants to hold a few candidate dates before deciding.
export function HoldDatesPicker() {
  const [count, setCount] = useState(1);
  const [values, setValues] = useState([{ date: "", shift: "NIGHT" }]);

  function updateValue(index: number, field: "date" | "shift", value: string) {
    setValues((current) => current.map((item, itemIndex) => (
      itemIndex === index ? { ...item, [field]: value } : item
    )));
  }

  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="grid gap-3 sm:grid-cols-[2fr_1fr]">
          <div>
            <label className={smallLabelClass} htmlFor={`date${index + 1}`}>Date {count > 1 ? index + 1 : ""}</label>
            <input
              id={`date${index + 1}`}
              name={`date${index + 1}`}
              type="date"
              required
              value={values[index]?.date ?? ""}
              onChange={(event) => updateValue(index, "date", event.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={smallLabelClass} htmlFor={`shift${index + 1}`}>Shift</label>
            <select
              id={`shift${index + 1}`}
              name={`shift${index + 1}`}
              value={values[index]?.shift ?? "NIGHT"}
              onChange={(event) => updateValue(index, "shift", event.target.value)}
              className={inputClass}
            >
              <option value="DAY">Day</option>
              <option value="NIGHT">Night</option>
            </select>
          </div>
          <div className="-mt-2 sm:col-span-2">
            <BookingAvailabilityHint date={values[index]?.date ?? ""} shift={values[index]?.shift ?? ""} />
          </div>
        </div>
      ))}

      <div className="flex gap-4">
        {count < 3 ? (
          <button
            type="button"
            onClick={() => {
              setValues((current) => [...current, { date: "", shift: "NIGHT" }]);
              setCount(count + 1);
            }}
            className="text-xs font-semibold text-primary hover:underline"
          >
            + Add another date
          </button>
        ) : null}
        {count > 1 ? (
          <button
            type="button"
            onClick={() => {
              setValues((current) => current.slice(0, -1));
              setCount(count - 1);
            }}
            className="text-xs font-semibold text-mute hover:underline"
          >
            − Remove last date
          </button>
        ) : null}
      </div>
    </div>
  );
}
