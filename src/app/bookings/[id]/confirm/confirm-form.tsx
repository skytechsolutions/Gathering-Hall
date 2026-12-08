"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { confirmBookingWithDetailsAction, type ActionState } from "@/lib/booking/actions";
import { Button } from "@/components/ui/button";

type Booking = {
  id: string;
  event_type: string | null;
  guest_count: number;
  male_waiter_required: boolean;
  male_waiter_quantity: number;
  female_waiter_required: boolean;
  female_waiter_quantity: number;
  dj_required: boolean;
  stage_required: boolean;
  notes: string | null;
};

const inputClass = "w-full rounded-lg border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10";
const labelClass = "mb-1.5 block text-sm font-medium text-body";

export function ConfirmForm({ booking }: { booking: Booking }) {
  const router = useRouter();
  const [maleWaiter, setMaleWaiter] = useState(booking.male_waiter_required);
  const [femaleWaiter, setFemaleWaiter] = useState(booking.female_waiter_required);

  async function action(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    const result = await confirmBookingWithDetailsAction(_prevState, formData);
    if (result && "success" in result) {
      router.push("/bookings");
      router.refresh();
    }
    return result;
  }

  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);

  return (
    <form action={formAction} className="max-w-3xl space-y-6 rounded-xl border border-hairline bg-canvas p-4 sm:p-6">
      <input type="hidden" name="bookingId" value={booking.id} />

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={labelClass} htmlFor="eventType">Event Type</label>
          <select id="eventType" name="eventType" required className={inputClass} defaultValue={booking.event_type ?? ""}>
            <option value="" disabled>Select event type</option>
            <option value="Barat">Barat</option>
            <option value="Walima">Walima</option>
            <option value="Mehndi">Mehndi</option>
            <option value="Mayoun">Mayoun</option>
            <option value="Nikkah">Nikkah</option>
            <option value="Engagement">Engagement</option>
            <option value="Dholki">Dholki</option>
            <option value="Birthday">Birthday</option>
            <option value="Corporate Event">Corporate Event</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <div>
          <label className={labelClass} htmlFor="guestCount">Guests</label>
          <input id="guestCount" name="guestCount" type="number" min={0} defaultValue={booking.guest_count} className={inputClass} />
        </div>
      </div>

      <fieldset className="grid gap-4 sm:grid-cols-2">
        <div className="flex items-center gap-3">
          <input id="maleWaiterRequired" name="maleWaiterRequired" type="checkbox" defaultChecked={booking.male_waiter_required} onChange={(event) => setMaleWaiter(event.target.checked)} />
          <label htmlFor="maleWaiterRequired" className="text-sm font-medium text-body">Male Waiter Required</label>
          {maleWaiter ? (
            <input name="maleWaiterQuantity" type="number" min={1} defaultValue={booking.male_waiter_quantity || 1} className="w-20 rounded-xl border border-hairline px-2 py-1.5 text-sm" />
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <input id="femaleWaiterRequired" name="femaleWaiterRequired" type="checkbox" defaultChecked={booking.female_waiter_required} onChange={(event) => setFemaleWaiter(event.target.checked)} />
          <label htmlFor="femaleWaiterRequired" className="text-sm font-medium text-body">Female Waiter Required</label>
          {femaleWaiter ? (
            <input name="femaleWaiterQuantity" type="number" min={1} defaultValue={booking.female_waiter_quantity || 1} className="w-20 rounded-xl border border-hairline px-2 py-1.5 text-sm" />
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <input id="djRequired" name="djRequired" type="checkbox" defaultChecked={booking.dj_required} />
          <label htmlFor="djRequired" className="text-sm font-medium text-body">DJ Required</label>
        </div>
        <div className="flex items-center gap-3">
          <input id="stageRequired" name="stageRequired" type="checkbox" defaultChecked={booking.stage_required} />
          <label htmlFor="stageRequired" className="text-sm font-medium text-body">Stage Required</label>
        </div>
      </fieldset>

      <div>
        <label className={labelClass} htmlFor="notes">Notes</label>
        <textarea id="notes" name="notes" rows={3} defaultValue={booking.notes ?? ""} className={inputClass} />
      </div>

      {state && "error" in state ? (
        <div className="rounded-2xl border border-error/20 bg-error/5 px-3 py-2 text-sm text-error">{state.error}</div>
      ) : null}

      <div className="flex flex-wrap gap-2">
        <Button
          type="submit"
          disabled={pending}
        >
          {pending ? "Confirming..." : "Confirm Booking"}
        </Button>
        <Button
          type="button"
          variant="secondary"
          onClick={() => router.push("/bookings")}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
