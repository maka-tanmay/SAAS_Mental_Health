"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/lib/store/AppContext";
import {
  LayoutDashboard,
  Users,
  GitCompare,
  TrendingUp,
  BookOpen,
  ClipboardList,
  FileText,
  Zap,
  Upload,
  Calculator,

  Settings,
  LogOut,
  ShieldCheck,
} from "lucide-react";

const NAV_SECTIONS = [
  {
    label: "Analytics",
    items: [
      { href: "/dashboard", label: "Practice Dashboard", icon: LayoutDashboard, roles: ["owner", "supervisor", "clinician"] },
      { href: "/clinicians", label: "Clinicians", icon: Users, roles: ["owner", "supervisor"] },
      { href: "/teams", label: "Team Comparison", icon: GitCompare, roles: ["owner", "supervisor"] },
      { href: "/retention", label: "Retention", icon: TrendingUp, roles: ["owner", "supervisor", "clinician"] },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/caseloads", label: "Caseloads", icon: BookOpen, roles: ["owner", "supervisor", "clinician"] },
      { href: "/compliance", label: "Overdue Notes", icon: ClipboardList, roles: ["owner", "supervisor", "clinician"] },
      { href: "/reports", label: "Reports", icon: FileText, roles: ["owner", "supervisor"] },
      { href: "/simulator", label: "What-If Simulator", icon: Zap, roles: ["owner", "supervisor"] },
    ],
  },
  {
    label: "Admin",
    items: [
      { href: "/import", label: "Import Data", icon: Upload, roles: ["owner"] },
      { href: "/roi", label: "ROI Calculator", icon: Calculator, roles: ["owner"] },
      { href: "/settings", label: "Settings", icon: Settings, roles: ["owner"] },
    ],
  },
];

const BARE_ROUTES = new Set(["/", "/onboarding"]);

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { identity, setIdentity, dataset } = useApp();

  if (BARE_ROUTES.has(pathname)) {
    return <>{children}</>;
  }

  const clinician = identity.clinicianId
    ? dataset.clinicians.find((c) => c.id === identity.clinicianId)
    : undefined;

  const activeClinicians = dataset.clinicians.filter((c) => c.active).length;

  function exitToLogin() {
    setIdentity({ role: "owner" });
    router.push("/");
  }

  const roleLabel =
    identity.role === "owner"
      ? "Owner / Admin"
      : identity.role === "supervisor"
        ? `Supervisor · ${identity.team}`
        : `${clinician?.name ?? "Clinician"}`;

  const roleInitial =
    identity.role === "owner" ? "O" : identity.role === "supervisor" ? "S" : (clinician?.name?.[0] ?? "C");

  return (
    <div className="flex min-h-screen w-full bg-slate-50">
      {/* Sidebar */}
      <aside className="no-print w-[224px] shrink-0 border-r border-slate-200/80 bg-white flex flex-col">
        {/* Logo */}
        <div className="px-4 pt-5 pb-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="h-7 w-7 rounded-lg bg-teal-700 flex items-center justify-center shrink-0">
              <span className="text-white text-[11px] font-bold tracking-tight">PV</span>
            </div>
            <div>
              <div className="text-[13px] font-semibold tracking-tight text-slate-900 leading-none">PracticeVital</div>
              <div className="text-[10px] text-slate-400 mt-0.5 leading-none truncate max-w-[130px]">Riverside Behavioral</div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 py-3 px-2 overflow-y-auto space-y-4">
          {NAV_SECTIONS.map((section) => {
            const visibleItems = section.items.filter((item) => item.roles.includes(identity.role));
            if (visibleItems.length === 0) return null;
            return (
              <div key={section.label}>
                <div className="px-2 mb-1 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                  {section.label}
                </div>
                <div className="space-y-0.5">
                  {visibleItems.map((item) => {
                    const active = pathname === item.href || pathname.startsWith(item.href + "/");
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] transition-colors ${
                          active
                            ? "bg-teal-50 text-teal-800 font-medium"
                            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                        }`}
                      >
                        <Icon
                          size={14}
                          className={active ? "text-teal-700" : "text-slate-400"}
                          strokeWidth={active ? 2.5 : 2}
                        />
                        {item.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Compliance badge */}
        <div className="px-3 py-2 border-t border-slate-100">
          <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
            <ShieldCheck size={11} className="text-emerald-500 shrink-0" />
            HIPAA · PIPEDA · PCI
          </div>
        </div>

        {/* User */}
        <div className="border-t border-slate-100 p-2">
          <div className="flex items-center gap-2.5 rounded-md px-2 py-2">
            <div className="h-6 w-6 rounded-full bg-slate-200 flex items-center justify-center shrink-0 text-[11px] font-semibold text-slate-600">
              {roleInitial}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[12px] font-medium text-slate-700 truncate">{roleLabel}</div>
              <div className="text-[10px] text-slate-400">{activeClinicians} clinicians</div>
            </div>
            <button
              onClick={exitToLogin}
              title="Switch role"
              className="shrink-0 text-slate-400 hover:text-slate-600 transition-colors"
            >
              <LogOut size={13} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="no-print h-12 border-b border-slate-200/80 bg-white flex items-center justify-between px-6 shrink-0">
          <div className="text-[13px] text-slate-500 font-medium">
            {identity.role === "owner" && "Owner view · all clinicians"}
            {identity.role === "supervisor" && `Supervisor view · ${identity.team}`}
            {identity.role === "clinician" && `Clinician view · ${clinician?.name ?? ""}`}
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 px-2 py-0.5 text-[11px] font-medium">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              HIPAA Compliant
            </span>
          </div>
        </header>
        <main className="flex-1 overflow-y-auto px-6 py-6">{children}</main>
      </div>
    </div>
  );
}
