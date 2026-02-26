import React from "react";
import axios from "axios";
import { NavLink } from "react-router-dom";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem("token")}` });

// builds a public URL for stored images
const FILE_BASE = (API || "").replace(/\/api\/?$/, "");
const toPublicUrl = (p) =>
  !p ? "" : /^https?:\/\//i.test(p) ? p : p.startsWith("/") ? `${FILE_BASE}${p}` : `${FILE_BASE}/${p}`;

export default function AdminBookings() {
  const [data, setData] = React.useState({ items: [], total: 0, page: 1, pageSize: 10 });
  const [loading, setLoading] = React.useState(true);

  // loads a page of summary rows
  const load = React.useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${API}/admin/bookings`, {
        params: { page, pageSize: 10 },
        headers: authHeaders(),
      });
      setData(data);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => { load(1); }, [load]);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Booked Tours</h1>

      <div className="overflow-x-auto rounded-2xl border border-token">
        <table className="min-w-full text-sm">
          <caption className="sr-only">Tours with confirmed bookings</caption>
          <thead className="brand-surface">
            <tr>
              <th scope="col" className="px-4 py-3 text-left">Tour</th>
              <th scope="col" className="px-4 py-3 text-left">Category</th>
              <th scope="col" className="px-4 py-3 text-right">Bookings</th>
              <th scope="col" className="px-4 py-3 text-right">Seats</th>
              <th scope="col" className="px-4 py-3 text-right">Revenue</th>
              <th scope="col" className="px-4 py-3 text-left">Last Booked</th>
              <th scope="col" className="px-4 py-3" />
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-4 py-6 text-center" colSpan={7} role="status" aria-busy="true">
                  Loading…
                </td>
              </tr>
            ) : !data.items.length ? (
              <tr>
                <td className="px-4 py-6 text-center" colSpan={7}>
                  No bookings yet.
                </td>
              </tr>
            ) : (
              data.items.map((t) => (
                <tr key={t.id} className="border-t border-token">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      {t.imageUrl ? (
                        // explicit size + lazy decode (helps CLS/Lighthouse)
                        <img
                          src={toPublicUrl(t.imageUrl)}
                          alt={`${t.name} cover`}
                          className="h-10 w-14 object-cover rounded"
                          width={112}
                          height={80}
                          loading="lazy"
                          decoding="async"
                        />
                      ) : null}
                      <div className="font-medium">{t.name}</div>
                    </div>
                  </td>
                  <td className="px-4 py-3">{t.category}</td>
                  <td className="px-4 py-3 text-right">{t.bookings}</td>
                  <td className="px-4 py-3 text-right">{t.seats}</td>
                  <td className="px-4 py-3 text-right">£{Number(t.revenue).toFixed(2)}</td>
                  <td className="px-4 py-3">{new Date(t.lastBooked).toLocaleString()}</td>
                  <td className="px-4 py-3 text-right">
                    <NavLink
                      to={`/admin/bookings/${t.id}`}
                      className="px-3 py-1 rounded border"
                      aria-label={`View bookings for ${t.name}`}
                    >
                      View
                    </NavLink>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pager {...data} onPageChange={(p) => load(p)} />
    </div>
  );
}

// small pager
function Pager({ page, pageSize, total, onPageChange }) {
  const maxPage = Math.max(1, Math.ceil((total || 0) / (pageSize || 10)));
  return (
    <div className="flex items-center justify-between text-sm">
      <div className="text-muted" aria-live="polite">
        Page {page} of {maxPage}
      </div>
      <div className="flex gap-2">
        <button
          className="px-3 py-1 border rounded"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
          type="button"
        >
          Prev
        </button>
        <button
          className="px-3 py-1 border rounded"
          disabled={page >= maxPage}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
          type="button"
        >
          Next
        </button>
      </div>
    </div>
  );
}
