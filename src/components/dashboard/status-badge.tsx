import type { ApplicationStatus } from "@/lib/validations/application";

const statusStyles: Record<ApplicationStatus, string> = {
  Applied: "bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400",

  "Under Review":
    "bg-purple-50 text-purple-700 dark:bg-purple-500/10 dark:text-purple-400",

  Interview:
    "bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400",

  Offer: "bg-green-50 text-green-700 dark:bg-green-500/10 dark:text-green-400",

  Rejected: "bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400",

  Withdrawn:
    "bg-slate-100 text-slate-700 dark:bg-slate-500/10 dark:text-slate-400",
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-3 py-1 text-xs font-semibold ${statusStyles[status]}`}
    >
      {status}
    </span>
  );
}
