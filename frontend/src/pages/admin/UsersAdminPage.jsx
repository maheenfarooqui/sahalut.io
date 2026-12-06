import { useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Search, Users } from "lucide-react";
import toast from "react-hot-toast";
import PageHeader from "../../components/common/PageHeader";
import FilterBar from "../../components/common/FilterBar";
import Pagination from "../../components/common/Pagination";
import { QueryError } from "../../components/common/QueryState";
import Card from "../../components/ui/Card";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import Input from "../../components/ui/Input";
import Select from "../../components/ui/Select";
import Skeleton from "../../components/ui/Skeleton";
import EmptyState from "../../components/ui/EmptyState";
import { adminService } from "../../services/admin.service";
import { useAuth } from "../../hooks/useAuth";
import { useDebounce } from "../../hooks/useDebounce";
import { getErrorMessage } from "../../lib/api";
import { queryKeys } from "../../lib/queryKeys";
import { formatDate, formatNumber } from "../../lib/format";

export default function UsersAdminPage() {
  const { user: me } = useAuth();
  const queryClient = useQueryClient();
  const [role, setRole] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const debouncedQ = useDebounce(q);

  const params = { role, q: debouncedQ, page, limit: 20 };
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: queryKeys.users(params),
    queryFn: () => adminService.users(params),
    placeholderData: keepPreviousData,
  });

  // Block par server us user ke live sockets bhi foran band kar deta hai
  const toggle = useMutation({
    mutationFn: ({ id, isActive }) => adminService.setUserActive(id, isActive),
    onSuccess: (u) => {
      queryClient.invalidateQueries({ queryKey: ["admin", "users"] });
      toast.success(`${u.username} ${u.isActive ? "activated" : "blocked"}`);
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  const counts = data?.countsByRole || {};

  return (
    <div>
      <PageHeader
        title="Users"
        description={`${formatNumber(counts.customer || 0)} customers · ${formatNumber(counts.provider || 0)} providers · ${formatNumber(counts.admin || 0)} admins`}
      />
      <FilterBar className="lg:grid-cols-3">
        <Input aria-label="Search users" placeholder="Name, email or area" icon={Search} value={q} onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        <Select aria-label="Role" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">All roles</option>
          <option value="customer">Customers</option>
          <option value="provider">Providers</option>
          <option value="admin">Admins</option>
        </Select>
      </FilterBar>

      {isError ? (
        <QueryError error={error} onRetry={refetch} />
      ) : isPending ? (
        <Skeleton className="h-80" />
      ) : data.users.length === 0 ? (
        <Card><EmptyState icon={Users} title="No users found" /></Card>
      ) : (
        <>
          <Card className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-mist-200 text-xs font-bold text-muted">
                <tr>
                  <th scope="col" className="px-5 py-3.5">User</th>
                  <th scope="col" className="px-5 py-3.5">Role</th>
                  <th scope="col" className="px-5 py-3.5">Area</th>
                  <th scope="col" className="px-5 py-3.5">Joined</th>
                  <th scope="col" className="px-5 py-3.5">Status</th>
                  <th scope="col" className="px-5 py-3.5"><span className="sr-only">Action</span></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-mist-200">
                {data.users.map((u) => (
                  <tr key={u._id} className="hover:bg-mist-50">
                    <td className="px-5 py-4">
                      <p className="font-bold text-navy-900">{u.fullName || u.username}</p>
                      <p className="text-xs text-muted">{u.email}</p>
                    </td>
                    <td className="px-5 py-4"><Badge status={u.role} /></td>
                    <td className="px-5 py-4 text-muted">{u.area || "-"}</td>
                    <td className="px-5 py-4 text-muted">{formatDate(u.createdAt)}</td>
                    <td className="px-5 py-4">{u.isActive === false ? <Badge tone="red">blocked</Badge> : <Badge tone="green">active</Badge>}</td>
                    <td className="px-5 py-4 text-right">
                      {u._id !== me._id && (
                        <Button
                          size="sm"
                          variant={u.isActive === false ? "outline" : "danger"}
                          loading={toggle.isPending && toggle.variables?.id === u._id}
                          onClick={() => toggle.mutate({ id: u._id, isActive: u.isActive === false })}
                        >
                          {u.isActive === false ? "Unblock" : "Block"}
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <Pagination page={data.page} pages={data.pages} total={data.total} onChange={setPage} />
        </>
      )}
    </div>
  );
}
