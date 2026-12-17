export const COLORS = ["#8b5cf6", "#22d3ee", "#3b82f6", "#f59e0b", "#10b981", "#f472b6", "#a3e635", "#fb7185"];
export const chart = {
  axis: { stroke: "#64748b", fontSize: 12, tickLine: false },
  grid: { stroke: "#ffffff14", vertical: false },
  tooltip: {
    contentStyle: { background: "#0f1533", border: "1px solid #ffffff22", borderRadius: 12 },
    itemStyle: { color: "#e2e8f0" },
    labelStyle: { color: "#94a3b8" },
    cursor: { fill: "#ffffff0a" },
  },
};
export const shortLabel = (s: string) => (s.length > 14 ? `${s.slice(0, 13)}…` : s);
