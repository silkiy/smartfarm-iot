import { cn } from "@/lib/cn";

type Tone = "primary" | "success" | "warning" | "danger";

const toneText: Record<Tone, string> = {
  primary: "text-primary",
  success: "text-success",
  warning: "text-warning",
  danger: "text-error",
};

export type TrendChartProps = {
  values: number[];
  min: number;
  max: number;
  unit: string;
  ariaLabel: string;
  xLabels: string[];
  tone?: Tone;
  threshold?: { value: number; label: string; tone: "warning" | "danger" };
  className?: string;
};

const WIDTH = 520;
const HEIGHT = 190;
const PAD = { top: 16, right: 16, bottom: 30, left: 46 };

/**
 * Dependency-free telemetry chart. The <title> plus aria-label give screen
 * readers a text alternative (AGENT.md §16.4).
 */
export function TrendChart({
  values,
  min,
  max,
  unit,
  ariaLabel,
  xLabels,
  tone = "primary",
  threshold,
  className,
}: TrendChartProps) {
  const innerWidth = WIDTH - PAD.left - PAD.right;
  const innerHeight = HEIGHT - PAD.top - PAD.bottom;
  const span = max - min || 1;

  const x = (index: number) =>
    PAD.left + (values.length <= 1 ? innerWidth / 2 : (index / (values.length - 1)) * innerWidth);
  const y = (value: number) =>
    PAD.top + (1 - (Math.min(max, Math.max(min, value)) - min) / span) * innerHeight;

  const points = values.map((value, index) => `${x(index)},${y(value)}`).join(" ");
  const area = [
    `M ${x(0)},${PAD.top + innerHeight}`,
    ...values.map((value, index) => `L ${x(index)},${y(value)}`),
    `L ${x(values.length - 1)},${PAD.top + innerHeight}`,
    "Z",
  ].join(" ");

  const lastX = x(values.length - 1);
  const lastY = y(values[values.length - 1] ?? min);

  const gridValues = [max, min + span / 2, min];
  const xIndexes = [0, Math.floor((values.length - 1) / 3), Math.floor(((values.length - 1) * 2) / 3), values.length - 1];

  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      className={cn("h-44 w-full", className)}
      role="img"
      aria-label={ariaLabel}
    >
      <title>{ariaLabel}</title>

      {gridValues.map((value) => (
        <g key={`grid-${value}`} className="text-outline-variant">
          <line
            x1={PAD.left}
            y1={y(value)}
            x2={WIDTH - PAD.right}
            y2={y(value)}
            stroke="currentColor"
            strokeDasharray="4 4"
            strokeWidth={1}
          />
          <text
            x={4}
            y={y(value) + 4}
            className="fill-on-surface-variant font-sans text-[11px]"
          >
            {Math.round(value)}
            {unit}
          </text>
        </g>
      ))}

      {threshold ? (
        <g className={threshold.tone === "danger" ? "text-error" : "text-warning"}>
          <line
            x1={PAD.left}
            y1={y(threshold.value)}
            x2={WIDTH - PAD.right}
            y2={y(threshold.value)}
            stroke="currentColor"
            strokeDasharray="6 4"
            strokeWidth={1.5}
          />
          <text
            x={WIDTH - PAD.right}
            y={y(threshold.value) - 5}
            textAnchor="end"
            className="fill-current font-sans text-[10px] font-semibold"
          >
            {threshold.label}
          </text>
        </g>
      ) : null}

      <path d={area} className={cn("fill-current opacity-10", toneText[tone])} />
      <polyline
        points={points}
        fill="none"
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        className={toneText[tone]}
      />
      <circle cx={lastX} cy={lastY} r={4} className={cn("fill-current", toneText[tone])} />

      {xIndexes.map((index, position) => (
        <text
          key={`x-${index}-${position}`}
          x={x(index)}
          y={HEIGHT - 8}
          textAnchor={position === 0 ? "start" : position === xIndexes.length - 1 ? "end" : "middle"}
          className="fill-on-surface-variant font-sans text-[11px]"
        >
          {xLabels[position] ?? ""}
        </text>
      ))}
    </svg>
  );
}
