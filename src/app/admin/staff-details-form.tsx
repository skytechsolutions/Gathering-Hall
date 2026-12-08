"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updateStaffDetailsAction, type UpdateStaffState } from "@/lib/admin/actions";
import { Button } from "@/components/ui/button";

const inputClass = "w-full rounded-lg border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10";

export function StaffDetailsForm({
  userId,
  fullName,
  phone,
}: {
  userId: string;
  fullName: string;
  phone: string | null;
}) {
  const router = useRouter();
  const action = updateStaffDetailsAction.bind(null, userId);
  const [state, formAction, pending] = useActionState<UpdateStaffState, FormData>(action, null);

  useEffect(() => {
    if (state && "success" in state) {
      router.push(`/admin/${userId}`);
      router.refresh();
    }
  }, [router, state, userId]);

  return (
    <form action={formAction} className="space-y-4 rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
      <div>
        <label htmlFor="fullName" className="mb-1.5 block text-sm font-medium text-body">Full name</label>
        <input id="fullName" name="fullName" required autoComplete="name" defaultValue={fullName} className={inputClass} />
      </div>
      <div>
        <label htmlFor="phone" className="mb-1.5 block text-sm font-medium text-body">Phone</label>
        <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" defaultValue={phone ?? ""} className={inputClass} />
      </div>
      <p className="text-xs text-mute">Account type and sign-in name can’t be changed here.</p>
      {state && "error" in state ? <p role="alert" className="text-sm text-error">{state.error}</p> : null}
      <div className="flex flex-col-reverse gap-2 sm:flex-row">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
        <Button type="button" variant="secondary" onClick={() => router.push(`/admin/${userId}`)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
