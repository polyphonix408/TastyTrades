'use client';

import { useState, useMemo } from 'react';
import { heatmapColor, formatCurrency } from '@/lib/utils';

interface HeatmapChartProps {
  xValues: number[];
  yValues: number[];
  data: number[][]; // data[yIdx][xIdx]
  xLabel: string;
  yLabel: string;
  formatX?: (v: number) => string;
  formatY?: (v: number) => string;
}

export default function HeatmapChart({
  xValues,
  yValues,
  data,
  xLabel,
  yLabel,
  formatX = (v) => `$${v.toFixed(0)}`,
  formatY = (v) => v.toFixed(0),
}: HeatmapChartProps) {
  const [hovered, setHovered] = useState<{ x: number; y: number } | null>(null);

  const { min, max } = useMemo(() => {
    let min = Infinity;
    let max = -Infinity;
    for (const row of data) {
      for (const v of row) {
        if (v < min) min = v;
        if (v > max) max = v;
      }
    }
    return { min, max };
  }, [data]);

  if (data.length === 0 || data[0].length === 0) {
    return (
      <div className="h-[400px] bg-slate-800/50 rounded-lg flex items-center justify-center text-slate-500">
        No data to display
      </div>
    );
  }

  const cellW = Math.max(Math.floor(700 / xValues.length), 8);
  const cellH = Math.max(Math.floor(400 / yValues.length), 8);
  const marginLeft = 70;
  const marginTop = 10;
  const marginBottom = 50;
  const marginRight = 20;
  const gridW = cellW * xValues.length;
  const gridH = cellH * yValues.length;
  const svgW = gridW + marginLeft + marginRight;
  const svgH = gridH + marginTop + marginBottom;

  // Show a subset of tick labels to avoid clutter
  const xTickStep = Math.max(1, Math.floor(xValues.length / 12));
  const yTickStep = Math.max(1, Math.floor(yValues.length / 10));

  return (
    <div className="relative">
      {/* Tooltip */}
      {hovered && (
        <div
          className="absolute z-10 px-3 py-2 rounded-lg text-xs bg-slate-800 border border-slate-600 shadow-xl pointer-events-none"
          style={{ top: 8, right: 8 }}
        >
          <div className="text-slate-400">{xLabel}: {formatX(xValues[hovered.x])}</div>
          <div className="text-slate-400">{yLabel}: {formatY(yValues[hovered.y])}</div>
          <div className="font-semibold mt-1" style={{ color: data[hovered.y][hovered.x] >= 0 ? '#22c55e' : '#ef4444' }}>
            P/L: {formatCurrency(data[hovered.y][hovered.x])}
          </div>
        </div>
      )}

      <svg width="100%" viewBox={`0 0 ${svgW} ${svgH}`} className="block">
        {/* Cells */}
        {data.map((row, yi) =>
          row.map((val, xi) => (
            <rect
              key={`${yi}-${xi}`}
              x={marginLeft + xi * cellW}
              y={marginTop + yi * cellH}
              width={cellW}
              height={cellH}
              fill={heatmapColor(val, min, max)}
              stroke={
                hovered && hovered.x === xi && hovered.y === yi
                  ? '#e2e8f0'
                  : 'none'
              }
              strokeWidth={hovered && hovered.x === xi && hovered.y === yi ? 1.5 : 0}
              onMouseEnter={() => setHovered({ x: xi, y: yi })}
              onMouseLeave={() => setHovered(null)}
              className="cursor-crosshair"
            />
          )),
        )}

        {/* X-axis labels */}
        {xValues.map((v, i) =>
          i % xTickStep === 0 ? (
            <text
              key={`xl-${i}`}
              x={marginLeft + i * cellW + cellW / 2}
              y={marginTop + gridH + 18}
              textAnchor="middle"
              fill="#64748b"
              fontSize={10}
            >
              {formatX(v)}
            </text>
          ) : null,
        )}

        {/* X-axis title */}
        <text
          x={marginLeft + gridW / 2}
          y={marginTop + gridH + 40}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize={11}
        >
          {xLabel}
        </text>

        {/* Y-axis labels */}
        {yValues.map((v, i) =>
          i % yTickStep === 0 ? (
            <text
              key={`yl-${i}`}
              x={marginLeft - 8}
              y={marginTop + i * cellH + cellH / 2 + 3}
              textAnchor="end"
              fill="#64748b"
              fontSize={10}
            >
              {formatY(v)}
            </text>
          ) : null,
        )}

        {/* Y-axis title */}
        <text
          x={14}
          y={marginTop + gridH / 2}
          textAnchor="middle"
          fill="#94a3b8"
          fontSize={11}
          transform={`rotate(-90, 14, ${marginTop + gridH / 2})`}
        >
          {yLabel}
        </text>
      </svg>
    </div>
  );
}
