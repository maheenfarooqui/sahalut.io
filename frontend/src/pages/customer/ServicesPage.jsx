import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Briefcase, MapPin, Search } from "lucide-react";
import PageHeader from "../../components/common/PageHeader";
import FilterBar from "../../components/common/FilterBar";
import Pagination from "../../components/common/Pagination";
import VerifiedBadge from "../../components/common/VerifiedBadge";
import Stars from "../../components/common/Stars";
import { QueryError } from "../../components/common/QueryState";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Skeleton from "../../components/ui/Skeleton";
import EmptyState from "../../components/ui/EmptyState";
import { providerService } from "../../services/provider.service";
import { useDebounce } from "../../hooks/useDebounce";
import { queryKeys } from "../../lib/queryKeys";
import { formatCurrency } from "../../lib/format";
import { AREAS, CATEGORIES, SERVICES, getService } from "../../config/catalog";

export default function ServicesPage() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get("q") || "");
  const debouncedQ = useDebounce(q);
  const category = params.get("category") || "";
  const service = params.get("service") || "";
  const area = params.get("area") || "";
  const sort = params.get("sort") || "";
  const page = Number(params.get("page")) || 1;

  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    if (key === "category") next.delete("service");
    setParams(next, { replace: true });
  };

  const filters = { category, service, area, sort, q: debouncedQ, page, limit: 12 };
  const { data, isPending, isError, error, refetch, isFetching } = useQuery({
    queryKey: queryKeys.providers(filters),
    queryFn: () => providerService.list(filters),
    placeholderData: keepPreviousData,
  });

  const serviceOptions = category ? SERVICES.filter((s) => s.category === category) : SERVICES;

  return (
    <div>
      <PageHeader title="Book a service" description="Only providers whose documents were checked by Sahulat are listed." />

      <FilterBar className="lg:grid-cols-5">
        <Input aria-label="Search providers" placeholder="Search by business name" icon={Search} value={q} onChange={(e) => setQ(e.target.value)} />
        <Select aria-label="Category" value={category} onChange={(e) => set("category", e.target.value)}>
          <option value="">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </Select>
        <Select aria-label="Service" value={service} onChange={(e) => set("service", e.target.value)}>
          <option value="">All services</option>
          {serviceOptions.map((s) => (
            <option key={s.code} value={s.code}>
              {s.name}
            </option>
          ))}
        </Select>
        <Select aria-label="Area" value={area} onChange={(e) => set("area", e.target.value)}>
          <option value="">All areas</option>
          {AREAS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </Select>
        <Select aria-label="Sort" value={sort} onChange={(e) => set("sort", e.target.value)}>
          <option value="">Top rated first</option>
          <option value="rate">Lowest hourly rate</option>
        </Select>
      </FilterBar>

      {isError ? (
        <QueryError error={error} onRetry={refetch} />
      ) : isPending ? (
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-52" />
          ))}
        </div>
      ) : data.providers.length === 0 ? (
        <Card>
          <EmptyState icon={Briefcase} title="No providers found" text="Try another area or service." />
        </Card>
      ) : (
        <>
          <div className={`grid gap-5 sm:grid-cols-2 xl:grid-cols-3 ${isFetching ? "opacity-70" : ""}`}>
            {data.providers.map((p) => (
              <Card key={p._id} className="flex flex-col p-5 transition-shadow hover:shadow-lift">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="truncate text-lg font-extrabold text-navy-900">{p.businessName}</h3>
                    <p className="text-xs text-muted">@{p.user?.username}</p>
                  </div>
                  {p.isVerified && <VerifiedBadge />}
                </div>
                <Stars value={p.ratingAvg} count={p.ratingCount} className="mt-2" />
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {p.services.slice(0, 3).map((c) => (
                    <span key={c} className="rounded-full bg-mist-100 px-2.5 py-0.5 text-xs font-semibold text-navy-800">
                      {getService(c)?.name || c}
                    </span>
                  ))}
                  {p.services.length > 3 && <span className="text-xs text-muted">+{p.services.length - 3}</span>}
                </div>
                <p className="mt-3 flex items-start gap-1.5 text-xs text-muted">
                  <MapPin className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {p.areas.length ? p.areas.join(", ") : "All areas"}
                </p>
                <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                  <p className="text-sm text-muted">
                    {p.hourlyRate ? (
                      <>
                        <b className="text-navy-900">{formatCurrency(p.hourlyRate)}</b>/hr
                      </>
                    ) : (
                      `${p.experienceYears || 0} yrs experience`
                    )}
                  </p>
                  <Link
                    to={`/dashboard/services/${p._id}${service ? `?service=${service}` : ""}`}
                    className="inline-flex h-9 items-center rounded-md bg-brand-500 px-3 text-sm font-semibold text-navy-950 hover:bg-brand-600"
                  >
                    View & book
                  </Link>
                </div>
              </Card>
            ))}
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={(p) => set("page", String(p))} />
        </>
      )}
    </div>
  );
}
