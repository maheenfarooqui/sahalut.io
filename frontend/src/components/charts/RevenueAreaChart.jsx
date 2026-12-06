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
                <stop offset="0%" stopColor="#f7a21b" stopOpacity={0.85} />
                <stop offset="100%" stopColor="#f7a21b" stopOpacity={0.05} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#e1e6ef" />
            <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5f6f86" }} />
            <YAxis
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 11, fill: "#5f6f86" }}
              tickFormatter={(v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v)}
            />
            <Tooltip
              formatter={(v) => [formatCurrency(v), "Revenue"]}
              contentStyle={{ borderRadius: 8, border: "none", boxShadow: "0 8px 24px rgba(18,41,74,.18)" }}
            />
            <Area type="monotone" dataKey="revenue" stroke="#1b3d66" strokeWidth={2.5} fill="url(#revFill)" />
          </AreaChart>
        </ResponsiveContainer>
      </ChartFill>
    </ChartCard>
  );
}
