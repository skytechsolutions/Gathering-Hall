"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MoreVertical, type LucideIcon } from "lucide-react";

export interface ActionMenuItem {
  label: string;
  icon: LucideIcon;
  onSelect: () => void;
  danger?: boolean;
}

const WIDTH = 176;

/** Three-dot menu. Rendered on <body> so scrolling tables cannot clip it. */
export function ActionMenu({ items, label = "Actions" }: { items: ActionMenuItem[]; label?: string }) {
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const open = () => {
    const rect = buttonRef.current!.getBoundingClientRect();
    const height = items.length * 36 + 12;
    // Flip above the button when there is no room below
    const top = rect.bottom + height + 8 > window.innerHeight ? rect.top - height - 4 : rect.bottom + 4;
    setPosition({ top, left: Math.max(8, rect.right - WIDTH) });
  };

  useEffect(() => {
    if (!position) return;
    const close = () => setPosition(null);
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Node;
      if (!menuRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", close);
    window.addEventListener("scroll", close, true);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [position]);

  if (items.length === 0) return null;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (position ? setPosition(null) : open())}
        aria-haspopup="menu"
        aria-expanded={Boolean(position)}
        aria-label={label}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#d6cec3] bg-white text-[#1f2421] hover:bg-[#ebe3d7] transition cursor-pointer"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {position &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{ ...position, width: WIDTH }}
            className="fixed z-[60] rounded-xl border border-[#e5ded4] bg-white p-1.5 shadow-[0_14px_34px_rgba(60,48,28,0.18)]"
          >
            {items.map(({ label: text, icon: Icon, onSelect, danger }) => (
              <button
                key={text}
                type="button"
                role="menuitem"
                onClick={() => {
                  setPosition(null);
                  onSelect();
                }}
                className={`flex h-9 w-full items-center gap-2.5 rounded-lg px-2.5 text-xs font-semibold transition cursor-pointer ${
                  danger ? "text-rose-700 hover:bg-rose-50" : "text-[#1f2421] hover:bg-[#f0eae1]"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {text}
              </button>
            ))}
          </div>,
          document.body
        )}
    </>
  );
}
