import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  title: string;
  value: string;
  description: string;
  icon: LucideIcon;
  trend?: string;
}

export function StatCard({
  title,
  value,
  description,
  icon: Icon,
  trend,
}: StatCardProps) {
  return (
    <div className="rounded-2xl border border-border bg-surface p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-muted">{title}</p>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-primary dark:bg-blue-500/10">
          <Icon size={20} />
        </div>
      </div>

      <div className="mt-5 flex items-end justify-between">
        <h3 className="text-3xl font-bold tracking-tight text-foreground">
          {value}
        </h3>

        {trend && (
          <span className="text-xs font-semibold text-success">{trend}</span>
        )}
      </div>

      <p className="mt-2 text-xs text-muted">{description}</p>
    </div>
  );
}
