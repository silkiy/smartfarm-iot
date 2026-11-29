import { cn } from "@/lib/cn";

export type BadgeTone =
  | "neutral"
  | "success"
  | "warning"
  | "danger"
  | "primary"
  | "accent";

const toneClass: Record<BadgeTone, string> = {
  neutral: "bg-surface-container-low text-on-surface-variant",
  success: "bg-success-container text-on-success-container",
  warning: "bg-warning-container text-on-warning-container",
  danger: "bg-error-container text-on-error-container",
  primary: "bg-primary-container text-on-primary-container",
  accent: "bg-accent text-on-accent",
};

const dotClass: Record<BadgeTone, string> = {
  neutral: "bg-outline",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-error",
  primary: "bg-primary",
  accent: "bg-on-accent",
};

type BadgeProps = {
  children: React.ReactNode;
  tone?: BadgeTone;
  dot?: boolean;
  className?: string;
};

/** Status pill. Text always carries the meaning, never colour alone. */
export function Badge({ children, tone = "neutral", dot = false, className }: BadgeProps) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center gap-1.5 rounded-full px-2.5 py-0.5 font-sans text-[11px] font-semibold uppercase tracking-[0.04em]",
        toneClass[tone],
        className,
      )}
    >
      {dot ? (
        <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dotClass[tone])} aria-hidden="true" />
      ) : null}
      {children}
    </span>
  );
}
