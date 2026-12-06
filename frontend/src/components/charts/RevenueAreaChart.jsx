import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartCard, { ChartFill } from "./ChartCard";
import { formatCurrency } from "../../lib/format";

export default function RevenueAreaChart({ data, title = "Revenue this year" }) {
  return (
    <ChartCard title={title}>
      <ChartFill minHeight={230} role="img" aria-label="Area chart of revenue per month">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
            <defs>
              <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#c8f53c" stopOpacity={0.85} />
                <stop offset="100%" stopColor="#c8f53c" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#26262b" />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#9b9ba6" }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "#9b9ba6" }}
              tickFormatter={(v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v)}
            />
            <Tooltip
              formatter={(v) => [formatCurrency(v), "Revenue"]}
              contentStyle={{ background: "#141416", border: "1px solid #2e2e33", color: "#f7f7f8" }} labelStyle={{ color: "#f7f7f8" }} itemStyle={{ color: "#c8f53c" }}
            />
            <Area type="monotone" dataKey="revenue" stroke="#6b6b75" strokeWidth={2.5} fill="url(#revFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartFill>
    </ChartCard>
  );
}
