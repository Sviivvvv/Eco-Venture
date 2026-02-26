import React from "react";
import RoleSelect from "./RoleSelect.jsx";

export default function UsersTable({ users, loading, savingId, onChangeRole, onDelete }) {
  // supports array or { items: [...] }
  const all = React.useMemo(() => {
    if (Array.isArray(users)) return users;
    if (users && Array.isArray(users.items)) return users.items;
    return [];
  }, [users]);

  // simple client-side pagination
  const [page, setPage] = React.useState(1);
  const [pageSize] = React.useState(10);
  React.useEffect(() => { setPage(1); }, [all.length]);

  const maxPage = Math.max(1, Math.ceil(all.length / pageSize));
  const startIdx = (page - 1) * pageSize;
  const pageItems = all.slice(startIdx, startIdx + pageSize);

  if (loading) return <div className="p-4 text-muted" role="status" aria-busy="true">Loading…</div>;

  return (
    <div className="panel rounded-2xl border border-token overflow-x-auto">
      <table className="min-w-full text-sm">
        <caption className="sr-only">Users</caption>
        <thead className="brand-surface text-xs uppercase tracking-wide">
          <tr>
            <th scope="col" className="p-3 text-left">ID</th>
            <th scope="col" className="p-3 text-left">Username</th>
            <th scope="col" className="p-3 text-left">Role</th>
            <th scope="col" className="p-3 text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          {pageItems.map((u, i) => (
            <tr
              key={u.id}
              className={`border-t border-token ${i % 2 === 0 ? "bg-transparent" : "bg-[color:var(--panel)]/35"} hover:bg-[color:var(--panel)]/60 transition-colors`}
            >
              <td className="p-3 align-middle">{u.id}</td>
              <td className="p-3 align-middle">{u.username}</td>
              <td className="p-3 align-middle">
                <RoleSelect
                  value={u.role?.toLowerCase() === "admin" ? "admin" : "customer"}
                  disabled={savingId === u.id}
                  onChange={(role) => onChangeRole?.(u.id, role)}
                />
              </td>
              <td className="p-3 align-middle">
                <div className="flex items-center justify-center">
                  <button
                    type="button" // prevents accidental form submit
                    className="px-3 py-1.5 rounded border border-red-400 text-red-400 hover:bg-red-400 hover:text-white"
                    onClick={() => onDelete?.(u.id)}
                    aria-label={`Delete user ${u.username || u.id}`}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}

          {!all.length && (
            <tr>
              <td className="p-6 text-center text-muted" colSpan={4}>
                No users.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {all.length > pageSize && (
        <Pager page={page} maxPage={maxPage} onPageChange={setPage} total={all.length} pageSize={pageSize} />
      )}
    </div>
  );
}

// small pager for client-side pages
function Pager({ page, maxPage, onPageChange, total, pageSize }) {
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);
  return (
    <div className="flex flex-col sm:flex-row gap-2 sm:items-center justify-between p-3 border-t border-token text-sm">
      <div className="text-muted" aria-live="polite">
        Showing <b>{start}</b>–<b>{end}</b> of <b>{total}</b>
      </div>
      <div className="flex gap-2">
        <button
          type="button"
          className="px-3 py-1 border rounded"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          Prev
        </button>
        <button
          type="button"
          className="px-3 py-1 border rounded"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= maxPage}
          aria-label="Next page"
        >
          Next
        </button>
      </div>
    </div>
  );
}
