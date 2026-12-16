"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  LayoutDashboard,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  Sparkles,
  FileSearch,
  FileCheck,
  MessagesSquare,
  PenLine,
  GraduationCap,
  Lightbulb,
  Settings,
  Plus,
  Briefcase,
  X,
} from "lucide-react";

const navigation = [
  {
    title: "Overview",
    href: "/",
    icon: LayoutDashboard,
  },
  {
    title: "Applications",
    href: "/applications",
    icon: BriefcaseBusiness,
  },
  {
    title: "Analytics",
    href: "/analytics",
    icon: ChartNoAxesCombined,
  },
  {
    title: "JobTrack AI",
    href: "/ai",
    icon: Sparkles,
  },
  {
    title: "Job Description Analyser",
    href: "/ai/job-description",
    icon: FileSearch,
  },
  {
    title: "CV Analyser",
    href: "/ai/cv-analysis",
    icon: FileCheck,
  },
  {
    title: "Interview Coach",
    href: "/ai/interview-coach",
    icon: MessagesSquare,
  },
  {
    title: "Writing Assistant",
    href: "/ai/writing-assistant",
    icon: PenLine,
  },
  {
    title: "Learning Roadmap",
    href: "/ai/learning-roadmap",
    icon: GraduationCap,
  },
  {
    title: "Career Insights",
    href: "/ai/career-insights",
    icon: Lightbulb,
  },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
  },
];

interface SidebarProps {
  mobile?: boolean;
  onNavigate?: () => void;
  onClose?: () => void;
}

export function Sidebar({ mobile = false, onNavigate, onClose }: SidebarProps) {
  const pathname = usePathname();

  function isActive(href: string) {
    if (href === "/" || href === "/ai") {
      return pathname === href;
    }

    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <aside
      className={`flex w-64 shrink-0 flex-col border-r border-border bg-surface px-5 py-6 ${
        mobile ? "h-dvh overflow-y-auto" : "h-full overflow-y-auto"
      }`}
    >
      <div className="mb-10 flex items-center justify-between gap-2">
        <Link href="/" onClick={onNavigate} className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Briefcase size={21} />
          </div>

          <div>
            <p className="text-base font-bold tracking-tight text-foreground">
              JobTrack <span className="text-primary">UK</span>
            </p>

            <p className="text-xs text-muted">Your career workspace</p>
          </div>
        </Link>

        {mobile && (
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-surface-secondary hover:text-foreground"
          >
            <X size={20} />
          </button>
        )}
      </div>

      <Link
        href="/applications/new"
        onClick={onNavigate}
        className="mb-8 flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary-hover"
      >
        <Plus size={18} />
        Add application
      </Link>

      <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wider text-muted">
        Workspace
      </p>

      <nav
        aria-label={mobile ? "Mobile navigation" : "Main navigation"}
        className="flex flex-col gap-1"
      >
        {navigation.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);

          return (
            <Link
              key={item.title}
              href={item.href}
              onClick={onNavigate}
              aria-current={
                active
                  ? pathname === item.href
                    ? "page"
                    : "location"
                  : undefined
              }
              className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-medium transition-colors ${
                active
                  ? "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400"
                  : "text-muted hover:bg-surface-secondary hover:text-foreground"
              }`}
            >
              <Icon size={19} />
              {item.title}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto pt-6">
        <div className="rounded-2xl bg-surface-secondary p-4">
          <p className="text-sm font-semibold text-foreground">
            Stay organised
          </p>

          <p className="mt-1 text-xs leading-5 text-muted">
            Keep your applications updated and stay on top of your job search.
          </p>
        </div>
      </div>
    </aside>
  );
}
