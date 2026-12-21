"use client";

import { Tabs, TabsList, TabsTrigger } from "@/components/Tabs";

const NAV: { label: string; href: string }[] = [
  { label: "Tổng quan", href: "/dashboard" },
  { label: "Sự kiện", href: "/dashboard/events" },
  { label: "Điểm danh", href: "/dashboard/attendance" },
  { label: "Duyệt minh chứng", href: "/dashboard/evidence" },
  { label: "Báo cáo", href: "/dashboard/reports" },
  { label: "Quản trị viên", href: "/dashboard/users" },
  { label: "Nhật ký hoạt động", href: "/dashboard/audit-logs" },
  { label: "Cài đặt", href: "/dashboard/settings" },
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
