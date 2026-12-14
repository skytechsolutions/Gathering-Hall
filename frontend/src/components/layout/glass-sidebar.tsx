"use client";

import React from "react";
import Link from "next/link";
import { LogOut, Plus, X, type LucideIcon } from "lucide-react";

export interface GlassSidebarNavItem {
  name: string;
  href: string;
  icon: LucideIcon;
}

interface GlassSidebarProps {
  brandTitle: string;
  brandSubtitle: string;
  brandLogoUrl?: string | null;
  brandIcon: LucideIcon;
  mobileSubLabel: string;
  navItems: GlassSidebarNavItem[];
  pathname: string;
  collapsed: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  userName?: string | null;
  userEmail?: string | null;
  fallbackInitial?: string;
  onLogout: () => void;
  /** Where the avatar and name at the bottom lead. */
  profileHref: string;
  quickAction?: {
    label: string;
    onClick: () => void;
  };
}

const GLASS_SHELL_CLASSES =
  "bg-[#fbf8f2] border border-[#e5ded4] text-[#1f2421] shadow-[0_18px_48px_rgba(60,48,28,0.14),0_2px_6px_rgba(60,48,28,0.06)]";

const ACTIVE_PILL_CLASSES =
  "bg-[#1e382b] border border-[#1e382b] text-white shadow-[0_8px_20px_rgba(30,56,43,0.28)]";

function GlassAmbientBackdrop({ roundedClass }: { roundedClass: string }) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${roundedClass}`}
    >
      <div className="absolute inset-0 bg-gradient-to-b from-white/70 via-transparent to-[#efe7d8]/60" />
    </div>
  );
}

export function GlassSidebar({
  brandTitle,
  brandSubtitle,
  brandLogoUrl,
  brandIcon: BrandIcon,
  mobileSubLabel,
  navItems,
  pathname,
  collapsed,
  mobileOpen,
  onCloseMobile,
  userName,
  userEmail,
  fallbackInitial = "U",
  onLogout,
  profileHref,
  quickAction,
}: GlassSidebarProps) {
  const initial = userName ? userName.charAt(0).toUpperCase() : fallbackInitial;

  const renderBrandBadge = (sizeClass = "h-11 w-11", iconClass = "h-5 w-5") =>
    brandLogoUrl ? (
      <div
        className={`${sizeClass} shrink-0 rounded-full overflow-hidden border border-[#e5ded4] bg-white shadow-[0_4px_12px_rgba(60,48,28,0.12)] flex items-center justify-center`}
      >
        <img src={brandLogoUrl} alt={brandTitle} className="h-full w-full object-cover rounded-full" />
      </div>
    ) : (
      <div
        className={`${sizeClass} shrink-0 rounded-full bg-gradient-to-br from-[#fbbf24] via-[#f5b400] to-[#eab308] border border-white/60 shadow-[0_4px_12px_rgba(245,180,0,0.32),inset_0_1px_1px_rgba(255,255,255,0.65)] flex items-center justify-center`}
      >
        <BrandIcon className={`${iconClass} text-[#18181b] stroke-[2.1]`} />
      </div>
    );

  return (
    <>
      {/* ============================================================== */}
      {/* DESKTOP GLASSMORPHISM SIDEBAR                                  */}
      {/* ============================================================== */}
      <aside
        className={`hidden lg:flex flex-col my-3 ml-3 rounded-[28px] shrink-0 z-40 select-none h-[calc(100vh-24px)] transition-all duration-300 ease-in-out relative ${GLASS_SHELL_CLASSES} ${
          collapsed ? "w-[82px] overflow-visible" : "w-64 overflow-hidden"
        }`}
      >
        <GlassAmbientBackdrop roundedClass="rounded-[28px]" />

        {/* Brand Header */}
        <div
          className={`relative z-10 flex items-center border-b border-[#e5ded4] transition-all duration-300 shrink-0 ${
            collapsed ? "justify-center px-2 py-4" : "px-4 py-4"
          }`}
        >
          <div className="flex items-center gap-3 truncate w-full">
            {renderBrandBadge()}
            {!collapsed && (
              <div className="overflow-hidden truncate flex-1 min-w-0">
                <h1 className="text-[15px] font-bold text-[#1f2421] tracking-tight leading-tight truncate">
                  {brandTitle}
                </h1>
                <p className="text-[11.5px] text-[#7a6f60] truncate leading-tight mt-0.5 font-medium">
                  {brandSubtitle}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Optional Quick Action (e.g. Super Admin "+ Add Hall Owner") */}
        {quickAction &&
          (!collapsed ? (
            <div className="relative z-10 px-3 pt-3.5 pb-1 shrink-0">
              <button
                onClick={quickAction.onClick}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-[#1e382b] hover:bg-[#2d4a3b] border border-[#1e382b] text-white font-semibold text-xs shadow-[0_6px_16px_rgba(30,56,43,0.25)] transition active:scale-[0.98] cursor-pointer"
              >
                <Plus className="h-4 w-4 stroke-[2.4]" />
                <span>{quickAction.label}</span>
              </button>
            </div>
          ) : (
            <div className="relative z-10 pt-3 pb-1 flex justify-center group shrink-0">
              <button
                onClick={quickAction.onClick}
                className="h-11 w-11 flex items-center justify-center rounded-2xl bg-[#1e382b] hover:bg-[#2d4a3b] border border-[#1e382b] text-white shadow-[0_6px_16px_rgba(30,56,43,0.25)] transition active:scale-95 cursor-pointer"
              >
                <Plus className="h-5 w-5 stroke-[2.4] group-hover:scale-110 transition-transform duration-200" />
              </button>
              <div className="absolute left-full ml-3.5 top-1/2 -translate-y-1/2 px-3.5 py-1.5 rounded-xl bg-white text-slate-900 font-bold text-xs shadow-lg border border-slate-100 opacity-0 pointer-events-none group-hover:opacity-100 transition-all duration-200 scale-95 group-hover:scale-100 origin-left z-50 whitespace-nowrap flex items-center">
                <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 bg-white rotate-45 border-l border-b border-slate-200" />
                <span>{quickAction.label}</span>
              </div>
            </div>
          ))}

        {/* Navigation Links */}
        {!collapsed ? (
          <nav className="relative z-10 flex-1 space-y-1.5 px-3 py-3.5 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`relative flex items-center gap-2.5 rounded-full py-1.5 pr-3 transition-all duration-200 group ${
                    isActive
                      ? `${ACTIVE_PILL_CLASSES} pl-2 font-semibold`
                      : "pl-3 text-[#4a4338] hover:text-[#1f2421] hover:bg-[#1e382b]/[0.06] border border-transparent font-medium"
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="h-5 w-[3px] rounded-full bg-white shadow-[0_0_8px_1px_rgba(255,255,255,0.7)] shrink-0"
                    />
                  )}
                  <span
                    className={`h-8.5 w-8.5 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isActive
                        ? "bg-white/15 border border-white/25 text-white"
                        : "bg-white border border-[#e5ded4] text-[#1e382b] shadow-[0_1px_2px_rgba(60,48,28,0.06)] group-hover:border-[#1e382b]/30"
                    }`}
                  >
                    <Icon className="h-[17px] w-[17px]" />
                  </span>
                  <span className="truncate text-[13px] tracking-[-0.01em]">{item.name}</span>
                </Link>
              );
            })}
          </nav>
        ) : (
          <nav className="relative z-10 flex-1 space-y-2.5 py-3 overflow-visible">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <div key={item.name} className="relative group flex justify-center">
                  <Link
                    href={item.href}
                    className={`flex items-center justify-center h-10 w-10 rounded-2xl transition-all duration-200 relative ${
                      isActive
                        ? "bg-[#1e382b] text-white border border-[#1e382b] shadow-[0_8px_20px_rgba(30,56,43,0.28)]"
                        : "bg-white border border-[#e5ded4] text-[#1e382b] hover:border-[#1e382b]/30 hover:bg-[#fffdf9]"
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px] shrink-0 transition-transform duration-200 group-hover:scale-110" />
                  </Link>
                  <div className="absolute left-full ml-3.5 top-1/2 -translate-y-1/2 px-3.5 py-1.5 rounded-xl bg-white text-slate-900 font-bold text-xs shadow-lg border border-slate-100 opacity-0 pointer-events-none group-hover:opacity-100 transition-all duration-200 scale-95 group-hover:scale-100 origin-left z-50 whitespace-nowrap flex items-center">
                    <span className="absolute -left-1 top-1/2 -translate-y-1/2 w-2 h-2 bg-white rotate-45 border-l border-b border-slate-200" />
                    <span>{item.name}</span>
                  </div>
                </div>
              );
            })}
          </nav>
        )}

        {/* User Account Footer */}
        <div className="relative z-10 border-t border-[#e5ded4] px-3.5 py-3.5 transition-all duration-300 shrink-0">
          {!collapsed ? (
            <div className="flex items-center justify-between gap-2">
              <Link
                href={profileHref}
                onClick={onCloseMobile}
                title="My Profile"
                className="flex items-center gap-2.5 min-w-0 flex-1 rounded-xl hover:bg-[#1e382b]/[0.06] transition"
              >
                <div className="h-10 w-10 shrink-0 rounded-full bg-gradient-to-br from-[#2d4a3b] to-[#1e382b] border border-white/40 text-white flex items-center justify-center font-bold text-sm shadow-[0_4px_12px_rgba(30,56,43,0.3)]">
                  {initial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-[#1f2421] truncate leading-tight">
                    {userName}
                  </p>
                  <p className="text-[11px] text-[#7a6f60] truncate leading-tight mt-0.5">
                    {userEmail}
                  </p>
                </div>
              </Link>
              <div className="flex items-center pl-2 border-l border-[#e5ded4] shrink-0">
                <button
                  onClick={onLogout}
                  title="Sign Out"
                  className="rounded-xl p-2 text-[#7a6f60] hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                >
                  <LogOut className="h-[18px] w-[18px]" />
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <Link
                href={profileHref}
                title={`My Profile (${userName ?? ""})`}
                className="h-10 w-10 shrink-0 rounded-full bg-gradient-to-br from-[#2d4a3b] to-[#1e382b] border border-white/40 text-white flex items-center justify-center font-bold text-sm shadow-[0_4px_12px_rgba(30,56,43,0.3)]"
              >
                {initial}
              </Link>
              <button
                type="button"
                onClick={onLogout}
                title="Sign Out"
                aria-label="Sign Out"
                className="rounded-xl p-2 text-[#7a6f60] hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
              >
                <LogOut className="h-[18px] w-[18px]" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* ============================================================== */}
      {/* MOBILE GLASSMORPHISM SLIDE-OUT DRAWER                          */}
      {/* ============================================================== */}
      <div
        className={`lg:hidden fixed inset-0 z-50 bg-black/50 backdrop-blur-xs transition-opacity duration-300 ease-in-out ${
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        onClick={onCloseMobile}
        aria-hidden={!mobileOpen}
      >
        <div
          className={`fixed inset-y-2 left-2 w-[290px] sm:w-[310px] max-w-[85vw] rounded-[28px] overflow-hidden flex flex-col transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${GLASS_SHELL_CLASSES} ${
            mobileOpen ? "translate-x-0" : "-translate-x-[110%]"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <GlassAmbientBackdrop roundedClass="rounded-[28px]" />

          {/* Mobile Header */}
          <div className="relative z-10 flex items-center justify-between border-b border-[#e5ded4] px-4 py-4">
            <div className="flex items-center gap-3 min-w-0">
              {renderBrandBadge("h-10 w-10", "h-5 w-5")}
              <div className="min-w-0">
                <h2 className="font-bold text-[#1f2421] text-[15px] leading-tight truncate">
                  {brandTitle}
                </h2>
                <span className="text-[11px] font-medium text-[#7a6f60] block truncate mt-0.5">
                  {userEmail || mobileSubLabel}
                </span>
              </div>
            </div>
            <button
              onClick={onCloseMobile}
              className="rounded-xl p-2 text-[#7a6f60] hover:text-[#1f2421] hover:bg-[#1e382b]/[0.06] transition cursor-pointer shrink-0"
              aria-label="Close menu"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {quickAction && (
            <div className="relative z-10 px-3 pt-3.5 pb-1 shrink-0">
              <button
                onClick={() => {
                  onCloseMobile();
                  quickAction.onClick();
                }}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl bg-[#1e382b] hover:bg-[#2d4a3b] border border-[#1e382b] text-white font-semibold text-xs shadow-[0_6px_16px_rgba(30,56,43,0.25)] transition active:scale-[0.98] cursor-pointer"
              >
                <Plus className="h-4 w-4 stroke-[2.4]" />
                <span>{quickAction.label}</span>
              </button>
            </div>
          )}

          {/* Mobile Nav Items */}
          <nav className="relative z-10 flex-1 space-y-1.5 overflow-y-auto overscroll-contain px-3 py-3.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={onCloseMobile}
                  className={`relative flex items-center gap-2.5 rounded-full py-1.5 pr-3 transition-all duration-200 group ${
                    isActive
                      ? `${ACTIVE_PILL_CLASSES} pl-2 font-semibold`
                      : "pl-3 text-[#4a4338] hover:text-[#1f2421] hover:bg-[#1e382b]/[0.06] border border-transparent font-medium"
                  }`}
                >
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="h-5 w-[3px] rounded-full bg-white shadow-[0_0_8px_1px_rgba(255,255,255,0.7)] shrink-0"
                    />
                  )}
                  <span
                    className={`h-8.5 w-8.5 rounded-xl flex items-center justify-center shrink-0 transition-all duration-200 ${
                      isActive
                        ? "bg-white/15 border border-white/25 text-white"
                        : "bg-white border border-[#e5ded4] text-[#1e382b] shadow-[0_1px_2px_rgba(60,48,28,0.06)]"
                    }`}
                  >
                    <Icon className="h-[17px] w-[17px]" />
                  </span>
                  <span className="truncate text-[13.5px]">{item.name}</span>
                </Link>
              );
            })}
          </nav>

          {/* Mobile Footer */}
          <div className="relative z-10 border-t border-[#e5ded4] px-4 py-3.5 mt-auto">
            <div className="flex items-center justify-between gap-2">
              <Link
                href={profileHref}
                onClick={onCloseMobile}
                title="My Profile"
                className="flex items-center gap-2.5 min-w-0 flex-1 rounded-xl hover:bg-[#1e382b]/[0.06] transition"
              >
                <div className="h-10 w-10 shrink-0 rounded-full bg-gradient-to-br from-[#2d4a3b] to-[#1e382b] border border-white/40 text-white flex items-center justify-center font-bold text-sm shadow-[0_4px_12px_rgba(30,56,43,0.3)]">
                  {initial}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13.5px] font-bold text-[#1f2421] truncate leading-tight">
                    {userName}
                  </p>
                  <p className="text-[11px] text-[#7a6f60] truncate leading-tight mt-0.5">
                    {userEmail}
                  </p>
                </div>
              </Link>
              <div className="flex items-center pl-2 border-l border-[#e5ded4] shrink-0">
                <button
                  onClick={() => {
                    onCloseMobile();
                    onLogout();
                  }}
                  title="Sign Out"
                  className="rounded-xl p-2 text-[#7a6f60] hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer"
                >
                  <LogOut className="h-[18px] w-[18px]" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
