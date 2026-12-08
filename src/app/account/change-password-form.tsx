"use client";

import { useActionState, useEffect, useRef } from "react";
import { changeOwnPasswordAction, type ChangePasswordState } from "@/lib/auth/actions";
import { PasswordField } from "@/components/password-field";
import { Button } from "@/components/ui/button";

const inputClass = "w-full rounded-lg border border-hairline bg-canvas px-3 py-2.5 text-sm text-ink outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/10";
const labelClass = "mb-1 block text-sm font-semibold text-body";

export function ChangePasswordForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState<ChangePasswordState, FormData>(changeOwnPasswordAction, null);

  useEffect(() => {
    if (state && "success" in state) {
      formRef.current?.reset();
    }
  }, [state]);

  return (
    <section className="rounded-xl border border-hairline bg-canvas p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-ink">Change password</h2>
      <form ref={formRef} action={formAction} className="mt-4 space-y-4">
        <div>
          <label className={labelClass} htmlFor="oldPassword">Current Password</label>
          <PasswordField id="oldPassword" name="oldPassword" required autoComplete="current-password" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="newPassword">New Password</label>
          <PasswordField id="newPassword" name="newPassword" required minLength={8} autoComplete="new-password" placeholder="At least 8 characters, letters + numbers" className={inputClass} />
        </div>
        <div>
          <label className={labelClass} htmlFor="confirmPassword">Confirm New Password</label>
          <PasswordField id="confirmPassword" name="confirmPassword" required minLength={8} autoComplete="new-password" className={inputClass} />
        </div>

        {state && "error" in state ? (
          <div className="rounded-2xl border border-error/20 bg-error/5 px-3 py-2 text-sm text-error">{state.error}</div>
        ) : null}
        {state && "success" in state ? (
          <div className="rounded-2xl border border-success-deep/20 bg-success-pale px-3 py-2 text-sm text-success-deep">Password updated.</div>
        ) : null}

        <Button
          type="submit"
          disabled={pending}
          className="mt-1"
        >
          {pending ? "Saving…" : "Update password"}
        </Button>
      </form>
    </section>
  );
}
