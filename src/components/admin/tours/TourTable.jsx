
import React from "react";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const FILE_BASE = (API || "").replace(/\/api\/?$/, "");
const toPublicUrl = (p) =>
  !p ? "" : /^https?:\/\//i.test(p) ? p : p.startsWith("/") ? `${FILE_BASE}${p}` : `${FILE_BASE}/${p}`;

export default function TourTable({ tours, loading, catNameById, onEdit, onDelete }) {
  const all = React.useMemo(() => {
    if (Array.isArray(tours)) return tours;
    if (tours && Array.isArray(tours.items)) return tours.items;
    return [];
  }, [tours]);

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
        <caption className="sr-only">Admin tours</caption>
        <thead className="brand-surface text-xs uppercase tracking-wide">
          <tr>
            <th scope="col" className="p-3 text-left">ID</th>
            <th scope="col" className="p-3 text-left">Name</th>
            <th scope="col" className="p-3 text-left">Category</th>
            <th scope="col" className="p-3 text-right">Price</th>
            <th scope="col" className="p-3 text-right pr-8 md:pr-12">Slots</th>{/* extra right padding */}
            <th scope="col" className="p-3 text-left whitespace-nowrap">Start</th>
            <th scope="col" className="p-3 text-left whitespace-nowrap">End</th>
            <th scope="col" className="p-3 text-left">Cover</th>
            <th scope="col" className="p-3 text-center">Actions</th>
          </tr>
        </thead>
        <tbody>
          {pageItems.map((t, i) => (
            <tr
              key={t.id}
              className={`border-t border-token ${i % 2 === 0 ? "bg-transparent" : "bg-[color:var(--panel)]/35"} hover:bg-[color:var(--panel)]/60 transition-colors`}
            >
              <td className="p-3 align-middle">{t.id}</td>
              <td className="p-3 align-middle">{t.name}</td>
              <td className="p-3 align-middle">
                {catNameById?.get?.(t.category_id) ?? t.category ?? t.category_id}
              </td>
              <td className="p-3 align-middle text-right">£{Number(t.price).toFixed(2)}</td>
              <td className="p-3 align-middle text-right pr-8 md:pr-12">{t.available_slots}</td>
              <td className="p-3 align-middle whitespace-nowrap">{t.start_date || "-"}</td>
              <td className="p-3 align-middle whitespace-nowrap">{t.end_date || "-"}</td>
              <td className="p-3 align-middle">
                {t.image_url ? (
                  <img
                    src={toPublicUrl(t.image_url)}
                    alt={t.name ? `${t.name} cover` : "Tour cover"}
                    className="h-10 w-16 object-cover rounded-md ring-1 ring-[color:var(--border)]"
                    width="64"
                    height="40"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  "-"
                )}
              </td>
              <td className="p-3 align-middle">
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded brand-surface hover:opacity-90"
                    onClick={() => onEdit?.(t.id)}
                    aria-label={`Edit tour ${t.name || t.id}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="px-3 py-1.5 rounded border border-red-400 text-red-400 hover:bg-red-400 hover:text-white"
                    onClick={() => onDelete?.(t.id)}
                    aria-label={`Delete tour ${t.name || t.id}`}
                  >
                    Delete
                  </button>
                </div>
              </td>
            </tr>
          ))}
          {!all.length && (
            <tr>
              <td className="p-6 text-center text-muted" colSpan={9}>
                No tours yet.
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
