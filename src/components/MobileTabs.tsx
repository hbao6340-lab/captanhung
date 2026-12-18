"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/Tabs";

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

const currentHref = (): string => {
  if (typeof window === "undefined") return "/dashboard";
  return NAV.find((n) => window.location.pathname === n.href)?.href ?? "/dashboard";
};

export default function MobileTabs() {
  return (
    <div className="md:hidden">
      <Tabs
        defaultValue={currentHref()}
        onValueChange={(href) => {
          window.location.assign(href);
        }}
        className="px-1 mb-4 overflow-x-auto pb-2 border-b border-gray-200"
      >
        <TabsList className="flex gap-1 min-w-max">
          {NAV.map((item) => (
            <TabsTrigger
              key={item.label}
              value={item.href}
              className="px-4 py-2.5 text-sm font-medium rounded-lg border whitespace-nowrap transition"
            >
              {item.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </div>
  );
}
