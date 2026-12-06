import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import Navbar from "../../components/layout/Navbar";
import Footer from "../../components/layout/Footer";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Alert from "../../components/ui/Alert";
import Skeleton from "../../components/ui/Skeleton";
import StatusTimeline, { StatusSteps } from "../../components/booking/StatusTimeline";
import { bookingService } from "../../services/booking.service";
import { getErrorMessage } from "../../lib/api";
import { formatDate } from "../../lib/format";

// Public page (QR code se khulta hai). Backend sirf limited info deta hai: koi naam, phone, address ya price nahi.
export default function TrackPage() {
  const { trackingNumber } = useParams();
  const navigate = useNavigate();
  const [value, setValue] = useState(trackingNumber || "");

  const { data, isPending, isError, error } = useQuery({
    queryKey: ["track", trackingNumber],
    queryFn: () => bookingService.track(trackingNumber),
    enabled: Boolean(trackingNumber),
    refetchInterval: 30_000, // public page par socket nahi, har 30 sec refresh
  });

  const submit = (e) => {
    e.preventDefault();
    const tn = value.trim().toUpperCase();
    if (tn) navigate(`/track/${tn}`);
  };

  return (
    <>
      <Navbar />
      <main className="min-h-[70vh] bg-gradient-to-b from-mist-200 to-mist-100 py-12">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h1 className="text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">Track a booking</h1>
          <p className="mt-2 text-muted">Enter the tracking number from your receipt, or scan its QR code.</p>

          <form onSubmit={submit} className="mt-6 flex gap-2">
            <Input aria-label="Tracking number" className="flex-1" icon={Search} placeholder="SH-2026-0001" value={value} onChange={(e) => setValue(e.target.value)} />
            <Button type="submit">Track</Button>
          </form>

          {trackingNumber && (
            <div className="mt-8">
              {isError ? (
                <Alert>{error?.response?.status === 404 ? `No booking found for ${trackingNumber}.` : getErrorMessage(error)}</Alert>
              ) : isPending ? (
                <Skeleton className="h-80" />
              ) : (
                <Card className="p-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm text-muted">Tracking number</p>
                      <p className="text-2xl font-extrabold text-navy-900">{data.trackingNumber}</p>
                    </div>
                    <Badge status={data.status} className="text-sm" />
                  </div>
                  <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                    <div><dt className="text-muted">Service</dt><dd className="font-semibold text-ink">{data.service} ({data.category})</dd></div>
                    <div><dt className="text-muted">Provider</dt><dd className="font-semibold text-ink">{data.provider || "-"}</dd></div>
                    <div><dt className="text-muted">Area</dt><dd className="font-semibold text-ink">{data.area}</dd></div>
                    <div><dt className="text-muted">Scheduled</dt><dd className="font-semibold text-ink">{formatDate(data.scheduledFor)} {data.slot}</dd></div>
                  </dl>
                  <div className="my-6">
                    <StatusSteps status={data.status} history={data.timeline} />
                  </div>
                  <StatusTimeline history={data.timeline} />
                  <p className="mt-6 text-xs text-muted">For privacy this page shows no names, phone numbers, address or price.</p>
                </Card>
              )}
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
