"use client";

import { useMemo } from "react";

type SparklineProps = {
  data: number[];
  width?: number;
  height?: number;
  positive?: boolean;
  className?: string;
};

export function Sparkline({
  data,
  width = 120,
  height = 32,
  positive,
  className,
}: SparklineProps) {
  const { line, area, min, max } = useMemo(() => {
    const clean = data.filter((v) => Number.isFinite(v));
    if (clean.length < 2) {
      return { line: "", area: "", min: 0, max: 0 };
    }

    const min = Math.min(...clean);
    const max = Math.max(...clean);
    const range = max - min || 1;
    const stepX = width / (clean.length - 1);

    const points = clean.map((value, index) => {
      const x = index * stepX;
      const y = height - ((value - min) / range) * (height - 4) - 2;
      return { x, y };
    });

    const line = points.map((p) => `${p.x},${p.y}`).join(" ");
    const area = `M0,${height} L${line.replace(/ /g, " L")} L${width},${height} Z`;

    return { line, area, min, max };
  }, [data, width, height]);

  if (!line) return null;

  const isPositive = positive ?? data[data.length - 1] >= data[0];
  const stroke = isPositive ? "#4bd49b" : "#ff737d";
  const gradientId = `spark-${isPositive ? "up" : "down"}-${width}-${height}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={className}
      role="img"
      aria-label="Мини-график цены"
    >
      <defs>
        <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity="0.35" />
          <stop offset="100%" stopColor={stroke} stopOpacity="0" />
        </linearGradient>
      </defs>

      <path d={area} fill={`url(#${gradientId})`} />
      <polyline
        points={line}
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
