import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import ChartCard, { ChartFill } from "./ChartCard";
import { formatNumber } from "../../lib/format";

// data: [{ label, value }] — theme ke navy/orange colors
export default function CountBarChart({ title, data, valueLabel = "Bookings", highlightMax = true, minHeight = 260, action }) {
  const max = Math.max(...data.map((d) => d.value), 0);
  return (
    <ChartCard title={title} action={action}>
      <ChartFill minHeight={minHeight} role="img" aria-label={`${title}: ${data.map((d) => `${d.label} ${d.value}`).join(", ")}`}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 4, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="#26262b" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 10, fill: "#9b9ba6" }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#9b9ba6" }} tickFormatter={(v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v)} />
            <Tooltip
              cursor={{ fill: "#1e1e22" }}
              formatter={(v) => [formatNumber(v), valueLabel]}
              contentStyle={{ background: "#141416", border: "1px solid #2e2e33", color: "#f7f7f8" }} labelStyle={{ color: "#f7f7f8" }} itemStyle={{ color: "#c8f53c" }}
            />
            <Bar dataKey="value" radius={0} maxBarSize={36}>
              {data.map((d) => (
                <Cell key={d.label} fill={highlightMax && d.value === max && max > 0 ? "#c8f53c" : "#6b6b75"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartFill>
    </ChartCard>
  );
}
