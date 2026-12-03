import type { ReadinessComponent } from "../types/readiness.ts";

interface ReadinessRadarChartProps {
  totalScore: number;
  components: ReadinessComponent[];
  beforeComponents?: ReadinessComponent[];
}

/** Converts a 0–100 score on an axis index into an (x, y) SVG point. */
function getRadarPoint(
  index: number,
  total: number,
  value: number,
  cx: number,
  cy: number,
  maxRadius: number
): { x: number; y: number } {
  // Start at top (-90 deg) and step clockwise around the circle.
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  const radius = (Math.max(0, Math.min(100, value)) / 100) * maxRadius;
  return {
    x: cx + radius * Math.cos(angle),
    y: cy + radius * Math.sin(angle),
  };
}

/** Joins all 5 component points into an SVG polygon points attribute string. */
function buildPolygonPoints(
  components: ReadinessComponent[],
  cx: number,
  cy: number,
  maxRadius: number
): string {
  return components
    .map((comp, idx) => {
      const pt = getRadarPoint(
        idx,
        components.length,
        comp.value,
        cx,
        cy,
        maxRadius
      );
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(" ");
}

/** Renders the 5-axis SVG pentagon radar chart and its legend. */
export function ReadinessRadarChart({
  totalScore,
  components,
  beforeComponents,
}: ReadinessRadarChartProps) {
  const cx = 170;
  const cy = 155;
  const maxRadius = 100;
  const gridLevels = [25, 50, 75, 100];

  return (
    <div className="flex flex-col items-center rounded-xl border border-slate-800 bg-slate-950/60 p-4">
      <svg
        viewBox="0 0 340 315"
        className="w-full max-w-sm"
        role="img"
        aria-label={`Readiness radar chart showing ${totalScore}% overall readiness across 5 dimensions`}
      >
        {/* Concentric pentagon grid rings */}
        {gridLevels.map((level) => {
          const pts = components
            .map((_, idx) => {
              const p = getRadarPoint(
                idx,
                components.length,
                level,
                cx,
                cy,
                maxRadius
              );
              return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
            })
            .join(" ");
          return (
            <polygon
              key={level}
              points={pts}
              fill="none"
              stroke="#334155"
              strokeWidth="1"
            />
          );
        })}

        {/* Radial axis lines and labels */}
        {components.map((comp, idx) => {
          const outer = getRadarPoint(
            idx,
            components.length,
            100,
            cx,
            cy,
            maxRadius
          );
          const labelPt = getRadarPoint(
            idx,
            components.length,
            125,
            cx,
            cy,
            maxRadius
          );
          return (
            <g key={comp.key}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="#334155"
                strokeWidth="1"
              />
              <text
                x={labelPt.x}
                y={labelPt.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#cbd5e1"
                fontSize="10"
                fontWeight="600"
              >
                {comp.label} ({comp.value}%)
              </text>
            </g>
          );
        })}

        {/* Optional Before polygon (dashed) */}
        {beforeComponents && (
          <polygon
            points={buildPolygonPoints(beforeComponents, cx, cy, maxRadius)}
            fill="rgba(148, 163, 184, 0.12)"
            stroke="#94a3b8"
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
        )}

        {/* Current / After polygon */}
        <polygon
          points={buildPolygonPoints(components, cx, cy, maxRadius)}
          fill="rgba(99, 102, 241, 0.30)"
          stroke="#818cf8"
          strokeWidth="2.5"
        />

        {/* Dots on current vertices */}
        {components.map((comp, idx) => {
          const pt = getRadarPoint(
            idx,
            components.length,
            comp.value,
            cx,
            cy,
            maxRadius
          );
          return (
            <circle key={comp.key} cx={pt.x} cy={pt.y} r="4" fill="#a5b4fc" />
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-indigo-400" />
          Current readiness
        </span>
        {beforeComponents && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full border border-dashed border-slate-400" />
            Before last submission
          </span>
        )}
      </div>
    </div>
  );
}
