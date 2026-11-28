import { useEffect, useRef } from "react";
import Chart, { type ChartConfiguration } from "chart.js/auto";
import type { ThemeMode } from "../types/dashboard";

interface ChartCanvasProps {
  config: ChartConfiguration;
  theme: ThemeMode;
  heightClass?: string;
}

export function ChartCanvas({
  config,
  theme,
  heightClass = "h-72",
}: ChartCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const isLight = theme === "light";
    Chart.defaults.color = isLight ? "#475569" : "#94a3b8";
    Chart.defaults.borderColor = isLight
      ? "rgba(15, 23, 42, 0.08)"
      : "rgba(148, 163, 184, 0.14)";

    if (chartRef.current) {
      chartRef.current.destroy();
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    chartRef.current = new Chart(ctx, config);

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [config, theme]);

  return (
    <div className={`relative w-full ${heightClass}`}>
      <canvas ref={canvasRef} />
    </div>
  );
}
