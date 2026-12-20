/* PowerBA x Bklit UI (MIT, https://bklit.com) React islands.
   Bklit is a React + shadcn/ui registry, not a vanilla JS library, so the
   suitable charts (composed bar+line, donut, KPI sparkline) run as small
   React roots inside the static dashboard. Map, tables, editor visuals and
   the visual gallery stay on ECharts. Source: bklit-src/ (registry copy). */
import React from "react";
import { createRoot } from "react-dom/client";
import { ComposedChart } from "./bklit-src/charts/composed-chart";
import { SeriesBar } from "./bklit-src/charts/series-bar";
import { Line } from "./bklit-src/charts/line-chart";
import { Grid } from "./bklit-src/charts/grid";
import { XAxis } from "./bklit-src/charts/x-axis";
import { YAxis } from "./bklit-src/charts/y-axis";
import { ChartTooltip } from "./bklit-src/charts/tooltip";
import { PieChart } from "./bklit-src/charts/pie-chart";
import { PieSlice } from "./bklit-src/charts/pie-slice";
import { PieCenter } from "./bklit-src/charts/pie-center";
import { AreaSparkline } from "./bklit-src/charts/sparkline";
import { Area } from "./bklit-src/charts/area";
import { curveMonotoneX } from "d3-shape";
import { GROUP_A } from "./bklit-group-a";
import { GROUP_B } from "./bklit-group-b";
import { GROUP_C } from "./bklit-group-c";

const roots = new WeakMap<Element, ReturnType<typeof createRoot>>();
const sigs = new WeakMap<Element, string>();
function unchanged(el: Element, sig: string) {
  const full = replayKey + ':' + sig;
  if (sigs.get(el) === full) return true;
  sigs.set(el, full); return false;
}
let replayKey = 0;

function mount(el: Element, node: React.ReactNode) {
  let root = roots.get(el);
  if (!root) { root = createRoot(el); roots.set(el, root); }
  root.render(<React.StrictMode>{node}</React.StrictMode>);
}

const compact = (v: number) =>
  Math.abs(v) >= 1e12 ? (v / 1e12).toFixed(2) + "T"
  : Math.abs(v) >= 1e9 ? (v / 1e9).toFixed(2) + "B"
  : Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(2) + "M"
  : Math.round(v).toLocaleString("en-US");

export interface ComboRow { date: Date; totalPrice: number; invoice: number }
const yDomains = {
  price: ([, max]: [number, number]) => [0, max * 1.08] as [number, number],
  invoice: ([, max]: [number, number]) => [0, max * 1.35] as [number, number],
};

function renderCombo(el: Element, rows: ComboRow[]) {
  if (unchanged(el, JSON.stringify(rows))) return;
  mount(el, (
    <ComposedChart
      key={"combo-" + replayKey}
      data={rows as unknown as Record<string, unknown>[]}
      aspectRatio=""
      style={{ height: "100%", width: "100%" }}
      margin={{ top: 18, right: 52, bottom: 24, left: 52 }}
      maxBarSize={42}
      yDomains={yDomains}
      revealSignature={String(replayKey)}
    >
      <Grid horizontal />
      <SeriesBar dataKey="totalPrice" yAxisId="price" radius={5}
        fill="color-mix(in oklch, var(--chart-1) 72%, transparent)" stroke="var(--chart-1)" />
      <Line dataKey="invoice" yAxisId="invoice" curve={curveMonotoneX}
        stroke="var(--chart-3)" strokeWidth={2.5} />
      <YAxis yAxisId="price" formatValue={compact} />
      <YAxis yAxisId="invoice" orientation="right" formatValue={compact} />
      <XAxis numTicks={{ base: 4, sm: 6, md: 12 }} />
      <ChartTooltip />
    </ComposedChart>
  ));
}


export interface DesignComboRow { date: Date; revenue: number; invoice: number; qty: number;
  cat4: number; cat7: number; cat8: number; other: number }
export type DesignComboVariant = "Bar + Line" | "Area + Line" | "Stacked Bar + Line" | "Dual Axis" | "Powerviz";

/* Combo design variants, bklit entrance + morph between variants (stable key),
   Powerviz-style gradient glow line and rounded bars. Original composition. */
function renderDesignCombo(el: Element, variant: DesignComboVariant, rows: DesignComboRow[]) {
  if (unchanged(el, variant + ':' + JSON.stringify(rows))) return;
  const bar = (key: string, axis: string, color: string, radius = 5) => (
    <SeriesBar key={key} dataKey={key} yAxisId={axis} radius={radius}
      fill={`color-mix(in oklch, ${color} 72%, transparent)`} stroke={color} />
  );
  const line = (key: string, axis: string, color: string, glow = false) => (
    <Line key={key} dataKey={key} yAxisId={axis} curve={curveMonotoneX}
      stroke={color} strokeWidth={2.5} glow={glow}
      {...(glow ? { strokeGradient: [color, "var(--chart-4)"] } : {})} />
  );
  let children: React.ReactNode;
  let stacked = false;
  if (variant === "Area + Line") {
    children = (<>
      <Area dataKey="revenue" yAxisId="left" fill="var(--chart-1)" stroke="var(--chart-1)"
        fillOpacity={0.38} curve={curveMonotoneX} showMarkers />
      {line("qty", "right", "var(--chart-3)")}
    </>);
  } else if (variant === "Stacked Bar + Line") {
    stacked = true;
    children = (<>
      {bar("cat4", "left", "var(--chart-1)", 4)}
      {bar("cat7", "left", "var(--chart-2)", 4)}
      {bar("cat8", "left", "var(--chart-4)", 4)}
      {bar("other", "left", "var(--chart-5)", 4)}
      {line("invoice", "right", "var(--chart-3)")}
    </>);
  } else if (variant === "Dual Axis") {
    children = (<>
      {bar("qty", "left", "var(--chart-2)")}
      {line("revenue", "right", "var(--chart-3)")}
    </>);
  } else if (variant === "Powerviz") {
    children = (<>
      {bar("revenue", "left", "var(--chart-1)", 10)}
      {line("invoice", "right", "var(--chart-3)", true)}
    </>);
  } else {
    children = (<>
      {bar("revenue", "left", "var(--chart-1)")}
      {line("invoice", "right", "var(--chart-3)")}
    </>);
  }
  mount(el, (
    <ComposedChart
      key={"design-combo-" + replayKey}
      data={rows as unknown as Record<string, unknown>[]}
      aspectRatio=""
      style={{ height: "100%", width: "100%" }}
      margin={{ top: 18, right: 56, bottom: 24, left: 56 }}
      maxBarSize={42}
      stacked={stacked}
      stackGap={stacked ? 2 : 0}
      yDomains={{
        left: ([, max]: [number, number]) => [0, max * 1.08] as [number, number],
        right: ([, max]: [number, number]) => [0, max * 1.35] as [number, number],
      }}
      revealSignature={String(replayKey)}
    >
      <Grid horizontal />
      {children}
      <YAxis yAxisId="left" formatValue={compact} />
      <YAxis yAxisId="right" orientation="right" formatValue={compact} />
      <XAxis numTicks={{ base: 4, sm: 6, md: 12 }} />
      <ChartTooltip />
    </ComposedChart>
  ));
}

export interface DonutSlice { label: string; value: number; color: string }
function renderDonut(el: Element, data: DonutSlice[]) {
  if (unchanged(el, JSON.stringify(data) + ':' + el.clientWidth + 'x' + el.clientHeight)) return;
  const total = data.reduce((a, d) => a + d.value, 0) || 1;
  const size = Math.max(180, Math.min(el.clientWidth || 320, (el.clientHeight || 320) - 96));
  mount(el, (
    <div key={"donut-" + replayKey} style={{ display: "flex", flexDirection: "column", alignItems: "center", height: "100%" }}>
      <PieChart data={data} size={size} innerRadius={size * 0.31} padAngle={0.012} cornerRadius={5}>
        {data.map((d, i) => (
          <PieSlice key={d.label} index={i} color={d.color} showGlow />
        ))}
        <PieCenter defaultLabel="QTY" />
      </PieChart>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "3px 10px", justifyContent: "center", fontSize: 10.5, lineHeight: 1.35, color: "var(--chart-label)", paddingTop: 2 }}>
        {data.map((d) => (
          <span key={d.label} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
            <span style={{ width: 9, height: 9, borderRadius: "50%", background: d.color, display: "inline-block" }} />
            {d.label} {(d.value / total * 100).toFixed(1)}%
          </span>
        ))}
      </div>
    </div>
  ));
}

function renderSpark(el: Element, values: number[], color: string) {
  if (unchanged(el, color + ':' + values.join(','))) return;
  mount(el, (
    <AreaSparkline
      key={"spark-" + replayKey + color}
      data={values.map((v) => ({ v }))}
      dataKey="v"
      height={28}
      fill="gradient"
      fillOpacity={0.32}
      endDot
      color={color}
      interactive={false}
    />
  ));
}

const CATALOG: Record<string, (d: never, design: string) => React.ReactNode> = {
  ...GROUP_A, ...GROUP_B, ...GROUP_C,
} as never;
function renderCatalog(el: Element, type: string, data: unknown, design: string) {
  const fn = CATALOG[type];
  if (!fn) return false;
  mount(el, <div key={type + design + replayKey} style={{ height: "100%", width: "100%" }}>
    {fn(data as never, design)}
  </div>);
  return true;
}

(window as unknown as { PowerBABklit: unknown }).PowerBABklit = {
  renderCombo, renderDesignCombo, renderDonut, renderSpark, renderCatalog,
  catalogTypes: Object.keys(CATALOG),
  replay() { replayKey++; },
  get replayKey() { return replayKey; },
};
