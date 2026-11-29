import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/cn";
import { sampleNoticeClass } from "@/components/ui/styles";
import { SAMPLE_NOTICE } from "@/lib/sample-data";

/** Visible marker that a screen still renders sample data. */
export function SampleNotice({
  children = SAMPLE_NOTICE,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <span className={cn(sampleNoticeClass, className)}>
      <FlaskConical size={13} strokeWidth={1.75} aria-hidden="true" />
      {children}
    </span>
  );
}
