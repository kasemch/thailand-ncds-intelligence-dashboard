import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import { BarChart, LineChart, ScatterChart, HeatmapChart } from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  VisualMapComponent,
  MarkLineComponent,
  GraphicComponent,
  TitleComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';
import { useApp } from '../state/AppContext';

echarts.use([
  BarChart,
  LineChart,
  ScatterChart,
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  VisualMapComponent,
  MarkLineComponent,
  GraphicComponent,
  TitleComponent,
  CanvasRenderer,
]);

/** Categorical palette validated for both light and dark surfaces. */
export const PALETTE = ['#0f766e', '#d97706', '#7c3aed', '#2563eb', '#db2777', '#65a30d', '#0891b2', '#dc2626', '#4b5563', '#a16207', '#9333ea'];

function cssVar(name: string): string {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v ? `rgb(${v.split(/\s+/).join(',')})` : '#888';
}

export function Chart({
  option,
  height = 320,
  synthetic = false,
  ariaLabel,
  testId,
}: {
  option: EChartsCoreOption;
  height?: number;
  synthetic?: boolean;
  ariaLabel: string;
  testId?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);
  const { theme, lang } = useApp();

  useEffect(() => {
    if (!ref.current) return;
    inst.current = echarts.init(ref.current, undefined, { renderer: 'canvas' });
    const ro = new ResizeObserver(() => inst.current?.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      inst.current?.dispose();
      inst.current = null;
    };
  }, []);

  useEffect(() => {
    if (!inst.current) return;
    const ink = cssVar('--c-ink');
    const subtle = cssVar('--c-subtle');
    const line = cssVar('--c-line');
    const surface = cssVar('--c-surface');
    const mono = theme === 'lab' ? '"IBM Plex Mono", monospace' : '"Sarabun", "Noto Sans Thai", system-ui, sans-serif';
    const watermark = synthetic
      ? [
          {
            type: 'text',
            right: 12,
            top: 6,
            z: 100,
            silent: true,
            style: { text: lang === 'th' ? '◇ ข้อมูลสังเคราะห์' : '◇ SYNTHETIC', fill: '#7c3aed', font: `600 11px ${mono}`, opacity: 0.85 },
          },
        ]
      : [];
    const base: EChartsCoreOption = {
      color: PALETTE,
      backgroundColor: 'transparent',
      textStyle: { color: ink, fontFamily: mono },
      tooltip: { backgroundColor: surface, borderColor: line, textStyle: { color: ink } },
      legend: { textStyle: { color: subtle }, type: 'scroll', bottom: 0 },
      graphic: watermark,
      animationDuration: 300,
    };
    const axisStyle = {
      axisLine: { lineStyle: { color: line } },
      axisLabel: { color: subtle },
      splitLine: { lineStyle: { color: line, type: 'dashed' as const } },
      nameTextStyle: { color: subtle },
    };
    const styleAxes = (ax: unknown) =>
      Array.isArray(ax) ? ax.map((a) => ({ ...axisStyle, ...a })) : ax ? { ...axisStyle, ...(ax as object) } : undefined;
    const o = option as Record<string, unknown>;
    const merged = { ...base, ...o, xAxis: styleAxes(o.xAxis), yAxis: styleAxes(o.yAxis), graphic: [...watermark, ...((o.graphic as unknown[]) ?? [])] };
    if (!o.xAxis) delete (merged as Record<string, unknown>).xAxis;
    if (!o.yAxis) delete (merged as Record<string, unknown>).yAxis;
    inst.current.setOption(merged, true);
  }, [option, theme, synthetic, lang]);

  return <div ref={ref} role="img" aria-label={ariaLabel} style={{ height, width: '100%' }} data-testid={testId} data-synthetic={synthetic} />;
}
