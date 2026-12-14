"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronDown, HelpCircle, LogOut, Mail, MessageCircle, Phone, User as UserIcon } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { settingsApi, PublicSupportSettings } from "@/services/api/settings.api";

interface UserMenuProps {
  name?: string | null;
  email?: string | null;
  roleLabel: string;
  profileHref: string;
  onLogout: () => void;
  /** Owners and staff can look up how to reach the Super Admin. */
  showHelp?: boolean;
}

const ITEM =
  "w-full flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#1f2421] hover:bg-[#f0eae1] transition cursor-pointer";

function SupportContacts() {
  const { data, isLoading } = useQuery<PublicSupportSettings | undefined>({
    queryKey: ["public-support-settings"],
    queryFn: async () => ((await settingsApi.getPublicSupport()) as { support: PublicSupportSettings }).support,
    // Ask again each time help is opened, so the Super Admin's latest numbers show
    staleTime: 0,
    refetchOnMount: "always",
  });

  let whatsapp = (data?.supportWhatsApp || "").replace(/\D/g, "");
  if (whatsapp.startsWith("00")) whatsapp = whatsapp.slice(2);
  else if (whatsapp.startsWith("0")) whatsapp = `92${whatsapp.slice(1)}`;

  const contacts = [
    data?.supportWhatsApp && { icon: MessageCircle, label: "WhatsApp", value: data.supportWhatsApp, href: `https://wa.me/${whatsapp}` },
    data?.supportPhone && { icon: Phone, label: "Call", value: data.supportPhone, href: `tel:${data.supportPhone.replace(/\s/g, "")}` },
    data?.supportEmail && { icon: Mail, label: "Email", value: data.supportEmail, href: `mailto:${data.supportEmail}` },
  ].filter(Boolean) as { icon: typeof Mail; label: string; value: string; href: string }[];

  return (
    <div className="mx-1 mb-1 rounded-lg border border-[#e5ded4] bg-white p-2">
      <p className="px-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-[#7a6f60]">Super Admin support</p>
      {isLoading ? (
        <p className="px-1 py-1 text-xs text-[#7a6f60]">Loading…</p>
      ) : contacts.length === 0 ? (
        <p className="px-1 py-1 text-xs text-[#7a6f60]">No support contact has been added yet.</p>
      ) : (
        contacts.map(({ icon: Icon, label, value, href }) => (
          <a
            key={label}
            href={href}
            target={label === "WhatsApp" ? "_blank" : undefined}
            rel="noopener noreferrer"
            className="flex items-center gap-2 rounded-md px-1 py-1.5 text-xs hover:bg-[#f0eae1]"
          >
            <Icon className="h-3.5 w-3.5 shrink-0 text-[#1e382b]" />
            <span className="min-w-0">
              <span className="block text-[10px] text-[#7a6f60] leading-tight">{label}</span>
              <span className="block truncate font-semibold text-[#1f2421] leading-tight">{value}</span>
            </span>
          </a>
        ))
      )}
    </div>
  );
}

/** Avatar in the top bar: opens profile, help and log out. */
export function UserMenu({ name, email, roleLabel, profileHref, onLogout, showHelp }: UserMenuProps) {
  const [open, setOpen] = useState(false);
  const [help, setHelp] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const initial = name ? name.charAt(0).toUpperCase() : "U";

  const close = () => {
    setOpen(false);
    setHelp(false);
  };

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative pl-2 border-l border-[#e5ded4] shrink-0">
      <button
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-xl p-0.5 pr-1 hover:bg-[#ebe3d7] transition cursor-pointer"
      >
        <span className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-gradient-to-tr from-[#1e382b] to-[#2d4a3b] text-white font-extrabold text-xs ring-2 ring-[#1e382b]/20 shrink-0">
          {initial}
        </span>
        <span className="hidden md:block text-left">
          <span className="block text-xs font-bold text-[#1f2421] leading-tight">{name}</span>
          <span className="block text-[10px] text-[#6c726d] font-medium leading-tight">{roleLabel}</span>
        </span>
        <ChevronDown className={`h-4 w-4 text-[#6c726d] transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-[#e5ded4] bg-[#faf7f2] p-1.5 shadow-[0_18px_40px_rgba(60,48,28,0.18)] z-50">
          <div className="px-3 py-2 border-b border-[#e5ded4] mb-1">
            <p className="truncate text-sm font-bold text-[#1f2421]">{name}</p>
            <p className="truncate text-xs text-[#7a6f60]">{email}</p>
          </div>
          <Link href={profileHref} onClick={close} role="menuitem" className={ITEM}>
            <UserIcon className="h-4 w-4 text-[#1e382b]" /> My Profile
          </Link>
          {showHelp && (
            <>
              <button type="button" onClick={() => setHelp((v) => !v)} aria-expanded={help} role="menuitem" className={ITEM}>
                <HelpCircle className="h-4 w-4 text-[#1e382b]" />
                <span className="flex-1 text-left">Help &amp; Support</span>
                <ChevronDown className={`h-3.5 w-3.5 text-[#6c726d] transition-transform ${help ? "rotate-180" : ""}`} />
              </button>
              {help && <SupportContacts />}
            </>
          )}
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              close();
              onLogout();
            }}
            className={`${ITEM} mt-1 border-t border-[#e5ded4] rounded-t-none !text-rose-700 hover:!bg-rose-50`}
          >
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </div>
      )}
    </div>
  );
}
