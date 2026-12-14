"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useAuth } from "@/context/auth-context";
import { authApi } from "@/services/api/auth.api";
import { PhoneInput } from "@/components/ui/numeric-inputs";
import { PasswordField } from "@/components/ui/password-field";

const CARD = "rounded-2xl border border-[#e5ded4] bg-[#faf7f2] p-5 sm:p-6 space-y-4 shadow-2xs";
const LABEL = "block text-xs font-bold text-[#1f2421]";
const INPUT =
  "mt-1.5 w-full rounded-lg border border-[#d6cec3] bg-white px-3.5 py-2 text-sm text-[#1f2421] focus:border-[#1e382b] focus:outline-none disabled:bg-[#f3eee6] disabled:text-[#7a6f60]";
const BUTTON =
  "rounded-lg bg-[#1e382b] hover:bg-[#162a20] px-4 py-2 text-xs font-semibold text-white transition cursor-pointer disabled:opacity-60";

type Message = { type: "success" | "error"; text: string } | null;

function Notice({ message }: { message: Message }) {
  if (!message) return null;
  return (
    <p
      role="status"
      className={`rounded-lg border px-3 py-2 text-xs font-medium ${
        message.type === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-rose-200 bg-rose-50 text-rose-700"
      }`}
    >
      {message.text}
    </p>
  );
}

const errorText = (err: unknown) => (err instanceof Error ? err.message : "Something went wrong.");

export default function ProfilePage() {
  const { user, updateProfile, logout, brandSettings } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState(user?.phone ?? "");
  const [profileMessage, setProfileMessage] = useState<Message>(null);
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [passwordMessage, setPasswordMessage] = useState<Message>(null);

  const saveProfile = useMutation({
    mutationFn: () => updateProfile({ name: name.trim(), phone: phone.trim() }),
    onSuccess: () => setProfileMessage({ type: "success", text: "Profile saved." }),
    onError: (err) => setProfileMessage({ type: "error", text: errorText(err) }),
  });

  const changePassword = useMutation({
    mutationFn: () => authApi.changePassword({ currentPassword: passwords.current, newPassword: passwords.next }),
    onSuccess: () => {
      setPasswordMessage({ type: "success", text: "Password changed. Please sign in again…" });
      setTimeout(() => logout(), 1500);
    },
    onError: (err) => setPasswordMessage({ type: "error", text: errorText(err) }),
  });

  if (!user) return null;
  const roleLabel = user.role === "STAFF" ? "Staff Member" : "Hall Owner";

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div>
        <h1 className="font-serif text-2xl sm:text-3xl text-[#1f2421] font-normal tracking-tight">My Profile</h1>
        <p className="text-xs text-[#7a6f60] mt-0.5">Your account details and password</p>
      </div>

      <div className={`${CARD} !space-y-0 flex items-center gap-4`}>
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#1e382b] to-[#2d4a3b] text-xl font-bold text-white">
          {user.name?.charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0">
          <p className="truncate text-lg font-bold text-[#1f2421]">{user.name}</p>
          <p className="truncate text-xs text-[#7a6f60]">
            {roleLabel} · {brandSettings.hallName}
          </p>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 items-start">
        <form
          className={CARD}
          onSubmit={(e) => {
            e.preventDefault();
            setProfileMessage(null);
            saveProfile.mutate();
          }}
        >
          <h2 className="text-sm font-bold text-[#1f2421]">Personal details</h2>
          <label className={LABEL}>
            Full name
            <input className={INPUT} required minLength={2} maxLength={100} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className={LABEL}>
            Phone number
            <PhoneInput className={INPUT} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300-1234567" />
          </label>
          <label className={LABEL}>
            Email
            <input className={INPUT} value={user.email} disabled />
          </label>
          <Notice message={profileMessage} />
          <button type="submit" className={BUTTON} disabled={saveProfile.isPending}>
            {saveProfile.isPending ? "Saving…" : "Save profile"}
          </button>
        </form>

        <form
          className={CARD}
          onSubmit={(e) => {
            e.preventDefault();
            setPasswordMessage(null);
            if (passwords.next !== passwords.confirm) {
              setPasswordMessage({ type: "error", text: "The new passwords do not match." });
              return;
            }
            changePassword.mutate();
          }}
        >
          <h2 className="text-sm font-bold text-[#1f2421]">Change password</h2>
          {(
            [
              ["current", "Current password", "current-password"],
              ["next", "New password", "new-password"],
              ["confirm", "Confirm new password", "new-password"],
            ] as const
          ).map(([key, label, autoComplete]) => (
            <label key={key} className={LABEL}>
              {label}
              <PasswordField
                className={INPUT}
                required
                minLength={key === "current" ? 1 : 6}
                autoComplete={autoComplete}
                value={passwords[key]}
                onChange={(e) => setPasswords({ ...passwords, [key]: e.target.value })}
              />
            </label>
          ))}
          <Notice message={passwordMessage} />
          <button type="submit" className={BUTTON} disabled={changePassword.isPending}>
            {changePassword.isPending ? "Changing…" : "Change password"}
          </button>
        </form>
      </div>
    </div>
  );
}
