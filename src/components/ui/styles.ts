/**
 * Shared surface styles so cards, fields, and labels stay identical across
 * pages (AGENT.md §16.3: no copy-pasted one-off styling).
 */
export const cardClass =
  "rounded-lg border border-outline-variant bg-surface shadow-card";

export const fieldClass =
  "w-full rounded-md border border-outline-variant bg-surface px-3 py-2.5 text-sm text-on-surface transition-colors duration-150 placeholder:text-outline hover:border-outline focus:border-primary disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-error";

export const fieldLabelClass =
  "font-sans text-xs font-semibold tracking-wide text-on-surface";

export const sectionTitleClass =
  "font-headline text-base font-semibold text-on-surface";

export const eyebrowClass =
  "font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-on-surface-variant";

export const monoClass =
  "font-mono text-[13px] tabular-nums text-on-surface-variant";

/** Visible notice for screens whose backend is not implemented yet. */
export const sampleNoticeClass =
  "inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-surface-container-low px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant";
