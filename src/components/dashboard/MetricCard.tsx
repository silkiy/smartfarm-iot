import { cn } from "@/lib/cn";
import { cardClass } from "@/components/ui/styles";

type MetricCardProps = {
  label: string;
  sublabel?: string;
  badge?: React.ReactNode;
  icon?: React.ReactNode;
  value: React.ReactNode;
  valueClassName?: string;
  detail?: React.ReactNode;
  visual?: React.ReactNode;
  className?: string;
};

export function MetricCard({
  label,
  sublabel,
  badge,
  icon,
  value,
  valueClassName,
  detail,
  visual,
  className,
}: MetricCardProps) {
  return (
    <article className={cn(cardClass, "flex h-full flex-col justify-between gap-4 p-5", className)}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-xs font-semibold tracking-wide text-on-surface-variant">{label}</h3>
          {sublabel ? (
            <p className="mt-0.5 text-[13px] leading-snug text-on-surface-variant">{sublabel}</p>
          ) : null}
        </div>
        {badge ?? icon ?? null}
      </header>

      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <p
            className={cn(
              "font-headline text-2xl font-bold leading-tight tracking-tight text-on-surface tabular-nums",
              valueClassName,
            )}
          >
            {value}
          </p>
          {detail ? (
            <p className="mt-1 text-[13px] leading-snug text-on-surface-variant tabular-nums">
              {detail}
            </p>
          ) : null}
        </div>
        {visual}
      </div>
    </article>
  );
}
