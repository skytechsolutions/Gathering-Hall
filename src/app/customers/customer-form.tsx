"use client";

import { useActionState } from "react";
import { useRouter } from "next/navigation";
import { createCustomerAction, updateCustomerAction, type ActionState } from "@/lib/customers/actions";
import { Button } from "@/components/ui/button";

export type CustomerFormValues = {
  id: string;
  full_name: string;
  phone: string | null;
  whatsapp_number: string | null;
  address: string | null;
  reference_name: string | null;
  reference_phone: string | null;
  notes: string | null;
};

const inputClass = "w-full rounded-lg border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition placeholder:text-ash focus:border-primary focus:ring-2 focus:ring-primary/10";
const labelClass = "mb-1.5 block text-sm font-medium text-body";

export function CustomerForm({ customer }: { customer?: CustomerFormValues }) {
  const router = useRouter();
  const editing = Boolean(customer);

  async function action(_prevState: ActionState, formData: FormData): Promise<ActionState> {
    const result = editing
      ? await updateCustomerAction(_prevState, formData)
      : await createCustomerAction(_prevState, formData);
    if (result && "success" in result) {
      if (customer) router.push(`/customers/${customer.id}`);
      router.refresh();
    }
    return result;
  }

  const [state, formAction, pending] = useActionState<ActionState, FormData>(action, null);

  return (
    <form action={formAction} className="grid gap-4 sm:grid-cols-2">
      {customer ? <input type="hidden" name="customerId" value={customer.id} /> : null}
      <div>
        <label className={labelClass} htmlFor="fullName">Full name</label>
        <input id="fullName" name="fullName" required autoComplete="name" defaultValue={customer?.full_name ?? ""} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="phone">Phone number</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required defaultValue={customer?.phone ?? ""} className={inputClass} placeholder="+92 300 1234567" />
        <p className="mt-1 text-xs text-mute">An existing phone number can’t be used for a second customer.</p>
      </div>
      <div>
        <label className={labelClass} htmlFor="whatsappNumber">WhatsApp number <span className="font-normal text-mute">(optional)</span></label>
        <input id="whatsappNumber" name="whatsappNumber" type="tel" inputMode="tel" defaultValue={customer?.whatsapp_number ?? ""} className={inputClass} placeholder="+92 300 1234567" />
      </div>
      <div>
        <label className={labelClass} htmlFor="address">Address</label>
        <input id="address" name="address" autoComplete="street-address" defaultValue={customer?.address ?? ""} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="referenceName">Referred by <span className="font-normal text-mute">(optional)</span></label>
        <input id="referenceName" name="referenceName" defaultValue={customer?.reference_name ?? ""} className={inputClass} />
      </div>
      <div>
        <label className={labelClass} htmlFor="referencePhone">Reference phone <span className="font-normal text-mute">(optional)</span></label>
        <input id="referencePhone" name="referencePhone" type="tel" inputMode="tel" defaultValue={customer?.reference_phone ?? ""} className={inputClass} />
      </div>
      <div className="sm:col-span-2">
        <label className={labelClass} htmlFor="notes">Notes</label>
        <textarea id="notes" name="notes" rows={3} defaultValue={customer?.notes ?? ""} className={inputClass} />
      </div>

      {state && "error" in state ? (
        <div role="alert" className="rounded-xl border border-error/20 bg-error/5 px-3 py-2 text-sm text-error sm:col-span-2">
          {state.error}
        </div>
      ) : null}
      {state && "success" in state ? (
        <div role="status" className="rounded-xl border border-success-deep/20 bg-success-pale px-3 py-2 text-sm text-success-deep sm:col-span-2">
          Customer {editing ? "updated" : "added"} successfully.
        </div>
      ) : null}

      <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row">
        <Button
          type="submit"
          disabled={pending}
        >
          {pending ? "Saving…" : editing ? "Save changes" : "Add customer"}
        </Button>
        {customer ? (
          <Button
            type="button"
            variant="secondary"
            onClick={() => router.push(`/customers/${customer.id}`)}
          >
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
