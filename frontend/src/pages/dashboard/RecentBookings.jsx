import { Link } from "react-router-dom";
import ChartCard from "../../components/charts/ChartCard";
import Badge from "../../components/ui/Badge";
import { formatDate } from "../../lib/format";

export default function RecentBookings({ title = "Recent bookings", bookings, role, empty }) {
  return (
    <ChartCard title={title} action={<Link to="/dashboard/bookings" className="text-sm font-bold text-brand-400 hover:underline">See all</Link>}>
      {bookings.length === 0 ? (
        <p className="py-6 text-center text-sm text-muted">{empty}</p>
      ) : (
        <ul className="divide-y divide-mist-200">
          {bookings.map((b) => (
            <li key={b._id}>
              <Link to={`/dashboard/bookings/${b._id}`} className="-mx-2 flex items-center justify-between gap-3 rounded-md px-2 py-3 hover:bg-mist-50">
                <span className="min-w-0">
                  <span className="block text-sm font-bold text-heading">
                    {b.trackingNumber} · {b.service?.name}
                  </span>
                  <span className="block truncate text-xs text-muted">
                    {role === "provider" ? b.customer?.username : b.providerProfile?.businessName} · {b.area} · {formatDate(b.scheduledFor)} {b.slot}
                  </span>
                </span>
                <Badge status={b.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </ChartCard>
  );
}
