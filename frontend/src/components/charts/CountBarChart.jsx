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
            <CartesianGrid vertical={false} stroke="#e1e6ef" />
            <XAxis dataKey="label" tickLine={false} axisLine={false} interval={0} tick={{ fontSize: 10, fill: "#5f6f86" }} />
            <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#5f6f86" }} tickFormatter={(v) => (v >= 1000 ? `${+(v / 1000).toFixed(1)}k` : v)} />
            <Tooltip
              cursor={{ fill: "#f6f8fb" }}
              formatter={(v) => [formatNumber(v), valueLabel]}
              contentStyle={{ borderRadius: 8, border: "none", boxShadow: "0 8px 24px rgba(18,41,74,.18)" }}
            />
            <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={36}>
              {data.map((d) => (
                <Cell key={d.label} fill={highlightMax && d.value === max && max > 0 ? "#f7a21b" : "#1b3d66"} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </ChartFill>
    </ChartCard>
  );
}
