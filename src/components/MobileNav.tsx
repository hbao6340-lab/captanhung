"use client";

import Link from "next/link";
import { useState } from "react";
import LogoutButton from "@/components/LogoutButton";

const NAV: { label: string; href: string }[] = [
  { label: "Overview", href: "/dashboard" },
  { label: "Events", href: "/dashboard/events" },
  { label: "Attendance", href: "/dashboard/attendance" },
  { label: "Evidence review", href: "/dashboard/evidence" },
  { label: "Reports", href: "/dashboard/reports" },
  { label: "Administrators", href: "/dashboard/users" },
  { label: "Audit logs", href: "/dashboard/audit-logs" },
  { label: "Settings", href: "/dashboard/settings" },
];

const isActive = (href: string) =>
  typeof window !== "undefined" && window.location.pathname === href;

export default function MobileNav({
  user,
}: {
  user: { full_name: string; email: string; role: string } | null;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      {/* Hamburger toggle button — rendered in the header flow */}
      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        className="md:hidden p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
      >
        <span className="sr-only">{open ? "Close menu" : "Open menu"}</span>
        {open ? (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        ) : (
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {/* Slide-out navigation drawer */}
      <div
        className={`fixed inset-0 z-50 flex ${
          open ? "translate-x-0" : "translate-x-full"
        } transition-transform duration-300 ease-in-out md:hidden`}
        aria-label="Navigation drawer"
        aria-modal={open ? "true" : undefined}
        role={open ? "dialog" : undefined}
      >
        <div
          className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          onClick={() => setOpen(false)}
        />
        <aside className="relative w-full max-w-xs bg-white border-l border-gray-200 flex flex-col h-full shadow-xl">
          <div className="px-6 py-4 border-b border-gray-200 flex justify-between items-center">
            <Link href="/dashboard" className="font-bold text-xl text-indigo-700">
              CAPTANHUNG Admin
            </Link>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close menu"
              className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {user ? (
            <div className="px-6 py-3">
              <div className="px-3 py-2 rounded-lg bg-gray-100 text-sm mb-4">
                <div className="font-medium text-gray-900">{user.full_name}</div>
                <div className="text-xs text-gray-500">{user.role}</div>
              </div>
              <nav className="space-y-1">
                {NAV.map((item) => (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                      isActive(item.href)
                        ? "bg-indigo-50 text-indigo-700"
                        : "text-gray-700 hover:bg-gray-100 hover:text-indigo-600"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </nav>
            </div>
          ) : (
            <nav className="px-6 py-6 space-y-1">
              {NAV.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={`block px-3 py-2.5 rounded-lg text-sm font-medium transition ${
                    isActive(item.href)
                      ? "bg-indigo-50 text-indigo-700"
                      : "text-gray-700 hover:bg-gray-100 hover:text-indigo-600"
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}

          <div className="mt-auto px-6 py-4 border-t border-gray-200">
            {user ? (
              <LogoutButton />
            ) : (
              <a
                href="/admin-login"
                onClick={() => setOpen(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-medium text-gray-600 hover:bg-gray-100 hover:text-indigo-600"
              >
                Sign in
              </a>
            )}
          </div>
        </aside>
      </div>
    </>
  );
}
