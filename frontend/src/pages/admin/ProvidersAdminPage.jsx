import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, ExternalLink, FileText, Search } from "lucide-react";
import toast from "react-hot-toast";
import PageHeader from "../../components/common/PageHeader";
import Pagination from "../../components/common/Pagination";
import { QueryError } from "../../components/common/QueryState";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Textarea from "../../components/ui/Textarea";
import Modal from "../../components/ui/Modal";
import Alert from "../../components/ui/Alert";
import Skeleton from "../../components/ui/Skeleton";
import Spinner from "../../components/ui/Spinner";
import EmptyState from "../../components/ui/EmptyState";
import { providerService } from "../../services/provider.service";
import { useDebounce } from "../../hooks/useDebounce";
import { getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { formatDateTime, formatNumber } from "../../lib/format";
import { getService } from "../../config/catalog";
import { cn } from "../../lib/cn";

const TABS = [
  { value: "pending", label: "Pending" },
  { value: "verified", label: "Verified" },
  { value: "rejected", label: "Rejected" },
  { value: "", label: "All" },
];
const DOC_LABEL = { cnicFront: "CNIC front", cnicBack: "CNIC back", certificate: "Certificate" };

function ReviewModal({ id, onClose }) {
  const queryClient = useQueryClient();
  const [reason, setReason] = useState("");
  const [rejecting, setRejecting] = useState(false);
  const { data: p, isPending, isError, error } = useQuery({ queryKey: queryKeys.application(id), queryFn: () => providerService.application(id) });

  const done = (msg) => {
    queryClient.invalidateQueries({ queryKey: ["providers"] });
    toast.success(msg);
    onClose();
  };
  const verify = useMutation({ mutationFn: () => providerService.verify(id), onSuccess: () => done("Provider verified") });
  const reject = useMutation({ mutationFn: () => providerService.reject(id, reason.trim()), onSuccess: () => done("Application rejected") });
  const err = verify.error || reject.error;

  return (
    <Modal open onClose={onClose} title="Provider application" className="max-w-2xl">
      {isError ? (
        <Alert>{getErrorMessage(error)}</Alert>
      ) : isPending ? (
        <div className="grid place-items-center py-10">
          <Spinner />
        </div>
      ) : (
        <div className="space-y-5">
          {err && <Alert>{getErrorMessage(err)}</Alert>}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xl font-extrabold text-navy-900">{p.businessName}</p>
              <p className="text-sm text-muted">
                {p.user?.username} · {p.user?.email} {p.user?.phone && `· ${p.user.phone}`}
              </p>
            </div>
            <Badge status={p.status} className="text-sm" />
          </div>
          {p.bio && <p className="text-sm text-ink">{p.bio}</p>}
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div><dt className="text-muted">Services</dt><dd className="font-semibold">{p.services.map((c) => getService(c)?.name || c).join(", ")}</dd></div>
            <div><dt className="text-muted">Areas</dt><dd className="font-semibold">{p.areas.join(", ") || "-"}</dd></div>
            <div><dt className="text-muted">Experience</dt><dd className="font-semibold">{p.experienceYears} years</dd></div>
            <div><dt className="text-muted">Hourly rate</dt><dd className="font-semibold">PKR {formatNumber(p.hourlyRate)}</dd></div>
          </dl>

          <div>
            <p className="mb-2 text-sm font-bold text-navy-900">Documents (admin only)</p>
            {p.documents.length === 0 ? (
              <p className="text-sm text-muted">No documents (imported from the data pack).</p>
            ) : (
              <div className="grid gap-3 sm:grid-cols-3">
                {p.documents.map((d) => (
                  <a key={d.type} href={d.url} target="_blank" rel="noopener noreferrer" className="group block overflow-hidden rounded-md ring-1 ring-mist-200 hover:ring-brand-500">
                    {d.mimeType?.startsWith("image/") ? (
                      <img src={d.url} alt={DOC_LABEL[d.type]} className="h-28 w-full bg-mist-100 object-cover" />
                    ) : (
                      <span className="grid h-28 place-items-center bg-mist-100 text-navy-700">
                        <FileText className="size-8" aria-hidden="true" />
                      </span>
                    )}
                    <span className="flex items-center justify-between gap-1 px-2 py-1.5 text-xs font-bold text-navy-900">
                      {DOC_LABEL[d.type] || d.type} <ExternalLink className="size-3" aria-hidden="true" />
                    </span>
                  </a>
                ))}
              </div>
            )}
          </div>

          {p.reviewHistory?.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-bold text-navy-900">History</p>
              <ul className="space-y-1 text-xs text-muted">
                {p.reviewHistory.map((h, i) => (
                  <li key={i}>
                    <b className="capitalize text-ink">{h.status}</b> · {formatDateTime(h.at)} · {h.by?.username || "-"} {h.reason && `· ${h.reason}`}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {rejecting && (
            <Textarea label="Rejection reason (the provider sees this)" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. CNIC photo is blurry" />
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-mist-200 pt-4">
            {(p.status === "pending" || p.status === "verified") &&
              (rejecting ? (
                <>
                  <Button variant="outline" onClick={() => setRejecting(false)}>Back</Button>
                  <Button variant="danger" loading={reject.isPending} disabled={reason.trim().length < 3} onClick={() => reject.mutate()}>
                    {p.status === "verified" ? "Remove verification" : "Reject"}
                  </Button>
                </>
              ) : (
                <Button variant="outline" className="text-red-700" onClick={() => setRejecting(true)}>
                  {p.status === "verified" ? "Remove badge" : "Reject"}
                </Button>
              ))}
            {p.status === "pending" && !rejecting && (
              <Button loading={verify.isPending} onClick={() => verify.mutate()}>
                <BadgeCheck className="size-4" aria-hidden="true" /> Verify provider
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function ProvidersAdminPage() {
  const [status, setStatus] = useState("pending");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const debouncedQ = useDebounce(q);

  const params = { status, q: debouncedQ, page, limit: 15 };
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.applications(params),
    queryFn: () => providerService.applications(params),
    placeholderData: keepPreviousData,
  });

  return (
    <div>
      <PageHeader title="Provider verification" description="Check documents, then verify or reject. Only verified providers are shown to customers." />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2" role="tablist">
          {TABS.map((t) => (
            <button
              key={t.label}
              role="tab"
              aria-selected={status === t.value}
              onClick={() => { setStatus(t.value); setPage(1); }}
              className={cn(
                "rounded-full px-4 py-2 text-sm font-bold",
                status === t.value ? "bg-navy-800 text-white" : "bg-white text-navy-900 shadow-card hover:bg-mist-100"
              )}
            >
              {t.label}
              {t.value && data?.countsByStatus && <span className="ml-1.5 opacity-70">{formatNumber(data.countsByStatus[t.value] || 0)}</span>}
            </button>
          ))}
        </div>
        <Input aria-label="Search business name" placeholder="Search business name" icon={Search} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} className="w-full sm:w-72" />
      </div>

      {isError ? (
        <QueryError error={error} onRetry={refetch} />
      ) : isPending ? (
        <Skeleton className="h-80" />
      ) : data.applications.length === 0 ? (
        <Card><EmptyState icon={BadgeCheck} title="Nothing to review" text="No applications match this filter." /></Card>
      ) : (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-mist-200 text-xs font-bold text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">Business</th>
                  <th scope="col" className="px-5 py-3.5">Services</th>
                  <th scope="col" className="px-5 py-3.5">Documents</th>
                  <th scope="col" className="px-5 py-3.5">Updated</th>
                  <th scope="col" className="px-5 py-3.5">Status</th>
                  <th scope="col" className="px-5 py-3.5"><span className="sr-only">Review</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist-200">
                {data.applications.map((a) => (
                  <tr key={a._id} className="hover:bg-mist-50">
                    <td className="px-5 py-4">
                      <p className="font-bold text-navy-900">{a.businessName}</p>
                      <p className="text-xs text-muted">{a.user?.email}</p>
                    </td>
                    <td className="px-5 py-4 text-muted">{a.services.map((c) => getService(c)?.name || c).join(", ")}</td>
                    <td className="px-5 py-4 text-muted">{a.documents?.length || 0} files</td>
                    <td className="px-5 py-4 text-muted">{formatDateTime(a.updatedAt)}</td>
                    <td className="px-5 py-4"><Badge status={a.status} /></td>
                    <td className="px-5 py-4 text-right">
                      <Button size="sm" variant={a.status === "pending" ? "primary" : "outline"} onClick={() => setOpenId(a._id)}>
                        {a.status === "pending" ? "Review" : "View"}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>
      )}

      {openId && <ReviewModal id={openId} onClose={() => setOpenId(null)} />}
    </div>
  );
}
