import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { BadgeCheck, Clock, FileText, Upload, XCircle } from "lucide-react";
import toast from "react-hot-toast";
import PageHeader from "../../components/common/PageHeader";
import { QueryError } from "../../components/common/QueryState";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Textarea from "../../components/ui/Textarea";
import Alert from "../../components/ui/Alert";
import Badge from "../../components/ui/Badge";
import Skeleton from "../../components/ui/Skeleton";
import { providerService } from "../../services/provider.service";
import { getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { formatDateTime } from "../../lib/format";
import { AREAS, CATEGORIES, SERVICES } from "../../config/catalog";
import { cn } from "../../lib/cn";

const DOCS = [
  { type: "cnicFront", label: "CNIC front", required: true },
  { type: "cnicBack", label: "CNIC back", required: true },
  { type: "certificate", label: "Skill / license certificate", required: false },
];
const MAX_MB = 5;
const ACCEPT = "image/jpeg,image/png,image/webp,application/pdf";

function StatusBanner({ profile }) {
  if (profile.status === "verified")
    return (
      <Alert type="success" className="mb-5">
        <b>You are verified.</b> Customers see your Verified badge and can book you. You can still edit your bio, rate and areas below.
      </Alert>
    );
  if (profile.status === "rejected")
    return (
      <Alert className="mb-5">
        <b>Your application was rejected.</b> Reason: {profile.rejectionReason}. Fix the issue and submit again with new documents.
      </Alert>
    );
  return (
    <Alert type="info" className="mb-5">
      <b>Application under review.</b> An admin is checking your documents. You will get a notification when it is decided.
    </Alert>
  );
}

function ChipToggle({ options, value, onChange, render = (o) => o, keyOf = (o) => o }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const k = keyOf(o);
        const on = value.includes(k);
        return (
          <button
            key={k}
            type="button"
            aria-pressed={on}
            onClick={() => onChange(on ? value.filter((v) => v !== k) : [...value, k])}
            className={cn(
              "rounded-full border px-3 py-1.5 text-xs font-bold transition-colors",
              on ? "border-navy-800 bg-navy-800 text-white" : "border-mist-300 bg-white text-navy-900 hover:border-brand-500"
            )}
          >
            {render(o)}
          </button>
        );
      })}
    </div>
  );
}

export default function ApplyPage() {
  const queryClient = useQueryClient();
  const profileQuery = useQuery({ queryKey: queryKeys.myProfile, queryFn: providerService.me });
  const profile = profileQuery.data;
  const verified = profile?.status === "verified";

  const [services, setServices] = useState(null);
  const [areas, setAreas] = useState(null);
  const [files, setFiles] = useState({});
  const [fileError, setFileError] = useState("");
  const selServices = services ?? profile?.services ?? [];
  const selAreas = areas ?? profile?.areas ?? [];

  const { register, handleSubmit, formState: { errors } } = useForm({
    values: {
      businessName: profile?.businessName || "",
      bio: profile?.bio || "",
      experienceYears: profile?.experienceYears ?? "",
      hourlyRate: profile?.hourlyRate ?? "",
    },
  });

  const onSaved = (p, msg) => {
    queryClient.setQueryData(queryKeys.myProfile, p);
    setFiles({});
    setServices(null);
    setAreas(null);
    toast.success(msg);
  };

  const apply = useMutation({
    mutationFn: providerService.apply,
    onSuccess: (p) => onSaved(p, "Application submitted. An admin will review it."),
  });
  const update = useMutation({
    mutationFn: providerService.updateMe,
    onSuccess: (p) => onSaved(p, "Profile updated"),
  });

  const pickFile = (type, file) => {
    setFileError("");
    if (file && file.size > MAX_MB * 1024 * 1024) {
      setFileError(`${file.name} is larger than ${MAX_MB} MB`);
      return;
    }
    setFiles((f) => ({ ...f, [type]: file }));
  };

  const onSubmit = (v) => {
    if (!selServices.length) {
      toast.error("Choose at least one service");
      return;
    }
    if (verified) {
      update.mutate({ ...v, services: selServices, areas: selAreas });
      return;
    }
    const existing = new Set((profile?.documents || []).map((d) => d.type));
    const missing = DOCS.filter((d) => d.required && !files[d.type] && !existing.has(d.type));
    if (missing.length) {
      setFileError(`Please upload: ${missing.map((m) => m.label).join(", ")}`);
      return;
    }
    // Multer multipart: text fields + files
    const fd = new FormData();
    fd.append("businessName", v.businessName);
    fd.append("bio", v.bio);
    if (v.experienceYears !== "") fd.append("experienceYears", v.experienceYears);
    if (v.hourlyRate !== "") fd.append("hourlyRate", v.hourlyRate);
    fd.append("services", selServices.join(","));
    fd.append("areas", selAreas.join(","));
    Object.entries(files).forEach(([type, file]) => file && fd.append(type, file));
    apply.mutate(fd);
  };

  if (profileQuery.isError) return <QueryError error={profileQuery.error} onRetry={profileQuery.refetch} />;
  if (profileQuery.isPending) return <Skeleton className="h-[32rem]" />;

  const mutation = verified ? update : apply;

  return (
    <div>
      <PageHeader
        title={verified ? "Your provider profile" : profile ? "Your application" : "Apply as a provider"}
        description="Upload your CNIC and certificate. Documents are only visible to you and Sahulat admins, never to customers."
        action={profile && <Badge status={profile.status} className="text-sm" />}
      />
      {profile && <StatusBanner profile={profile} />}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-5 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="space-y-5 p-6">
          {mutation.isError && <Alert>{getErrorMessage(mutation.error, "Could not save")}</Alert>}
          <Input label="Business name" placeholder="Ali Plumbing Services" error={errors.businessName && "Business name is required"} {...register("businessName", { required: true })} />
          <Textarea label="About your work" rows={3} maxLength={1000} placeholder="Years of experience, tools, what you are good at" {...register("bio")} />
          <div className="grid gap-5 sm:grid-cols-2">
            <Input label="Experience (years)" type="number" min={0} max={60} {...register("experienceYears")} />
            <Input label="Hourly rate (PKR)" type="number" min={0} {...register("hourlyRate")} />
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Services you offer</p>
            <div className="space-y-3">
              {CATEGORIES.map((c) => (
                <div key={c}>
                  <p className="mb-1.5 text-xs font-bold text-muted">{c}</p>
                  <ChipToggle
                    options={SERVICES.filter((s) => s.category === c)}
                    keyOf={(s) => s.code}
                    render={(s) => s.name}
                    value={selServices}
                    onChange={setServices}
                  />
                </div>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-sm font-semibold text-ink">Areas you serve in Karachi</p>
            <ChipToggle options={AREAS} value={selAreas} onChange={setAreas} />
          </div>
        </Card>

        <div className="space-y-5">
          {!verified && (
            <Card className="space-y-4 p-6">
              <h3 className="flex items-center gap-2 font-bold text-navy-900">
                <Upload className="size-4" aria-hidden="true" /> Documents
              </h3>
              <p className="text-xs text-muted">JPG, PNG, WEBP or PDF, up to {MAX_MB} MB each.</p>
              {fileError && <Alert>{fileError}</Alert>}
              {DOCS.map((d) => {
                const saved = profile?.documents?.find((x) => x.type === d.type);
                return (
                  <div key={d.type} className="rounded-md border border-dashed border-mist-300 p-3">
                    <label className="block text-sm font-semibold text-ink" htmlFor={`doc-${d.type}`}>
                      {d.label} {d.required ? <span className="text-red-600">*</span> : <span className="text-muted">(optional)</span>}
                    </label>
                    {saved && !files[d.type] && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-emerald-700">
                        <FileText className="size-3.5" aria-hidden="true" /> Uploaded: {saved.originalName || d.type}. Choose a file to replace it.
                      </p>
                    )}
                    <input
                      id={`doc-${d.type}`}
                      type="file"
                      accept={ACCEPT}
                      onChange={(e) => pickFile(d.type, e.target.files?.[0])}
                      className="mt-2 block w-full text-sm text-muted file:mr-3 file:rounded-md file:border-0 file:bg-navy-800 file:px-3 file:py-1.5 file:text-sm file:font-semibold file:text-white hover:file:bg-navy-900"
                    />
                  </div>
                );
              })}
            </Card>
          )}

          <Button type="submit" size="lg" className="w-full" loading={mutation.isPending}>
            {verified ? "Save profile" : profile ? "Submit again" : "Submit application"}
          </Button>

          {profile?.reviewHistory?.length > 0 && (
            <Card className="p-6">
              <h3 className="font-bold text-navy-900">Review history</h3>
              <ul className="mt-3 space-y-3 text-sm">
                {[...profile.reviewHistory].reverse().map((h, i) => {
                  const Icon = h.status === "verified" ? BadgeCheck : h.status === "rejected" ? XCircle : Clock;
                  return (
                    <li key={i} className="flex gap-3">
                      <Icon className={cn("mt-0.5 size-4 shrink-0", h.status === "verified" ? "text-emerald-600" : h.status === "rejected" ? "text-red-600" : "text-brand-600")} aria-hidden="true" />
                      <div>
                        <p className="font-semibold capitalize text-ink">{h.status}</p>
                        {h.reason && <p className="text-muted">{h.reason}</p>}
                        <p className="text-xs text-muted">{formatDateTime(h.at)}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>
          )}
        </div>
      </form>
    </div>
  );
}
