import { ChevronLeft, ChevronRight } from "lucide-react";
import Button from "../ui/Button";
import { formatNumber } from "../../lib/format";

export default function Pagination({ page, pages, total, onChange }) {
  if (!pages || pages <= 1) return total ? <p className="mt-4 text-sm text-muted">{formatNumber(total)} results</p> : null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
      <p className="text-muted">
        Page <b className="text-navy-900">{page}</b> of {formatNumber(pages)} · {formatNumber(total)} results
      </p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
          <ChevronLeft className="size-4" aria-hidden="true" /> Previous
        </Button>
        <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
          Next <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
}
