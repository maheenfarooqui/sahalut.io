import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { QrCode, Search } from "lucide-react";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import { Reveal } from "../../components/motion/Reveal";

export default function TrackSection() {
  const [tn, setTn] = useState("");
  const navigate = useNavigate();
  return (
    <section id="track" className="bg-surface py-20">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
        <Reveal>
          <span className="grid size-12 place-items-center bg-brand-500 text-black animate-float">
            <QrCode className="size-6" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-3xl font-extrabold tracking-tight text-heading sm:text-4xl">Track any booking</h2>
          <p className="mt-4 max-w-md leading-relaxed text-muted">
            Every receipt has a QR code. Scan it or type the tracking number to see the live status. No login needed, and no personal details are shown.
          </p>
        </Reveal>
        <Reveal delay={0.15}>
        <Card className="p-6 ring-1 ring-mist-200 sm:p-8">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (tn.trim()) navigate(`/track/${tn.trim().toUpperCase()}`);
            }}
            className="space-y-4"
          >
            <Input label="Tracking number" icon={Search} placeholder="SH-2026-0001" value={tn} onChange={(e) => setTn(e.target.value)} />
            <Button type="submit" size="lg" className="w-full">
              Track booking
            </Button>
          </form>
        </Card>
        </Reveal>
      </div>
    </section>
  );
}
