import React from 'react';
import axios from 'axios';
import { useParams } from 'react-router-dom';

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const authHeaders = () => ({ Authorization: `Bearer ${localStorage.getItem('token')}` });

export default function AdminBookingsDetail() {
  const { tourId } = useParams();
  const [data, setData] = React.useState({ items: [], total: 0, page: 1, pageSize: 10, tour: null });
  const [loading, setLoading] = React.useState(true);
  const [receipt, setReceipt] = React.useState(null); // {html,email,bookingId}

  // loads one page
  const load = React.useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${API}/admin/bookings/${tourId}`, {
        params: { page, pageSize: 10 },
        headers: authHeaders(),
      });
      setData(data);
    } finally {
      setLoading(false);
    }
  }, [tourId]);

  React.useEffect(() => { load(1); }, [load]);

  // fetches a receipt preview
  const openReceipt = async (bookingId) => {
    const { data } = await axios.get(`${API}/admin/bookings/${bookingId}/receipt`, { headers: authHeaders() });
    setReceipt({ ...data, bookingId });
  };

  // resends the receipt email
  const resend = async () => {
    if (!receipt) return;
    await axios.post(`${API}/admin/bookings/${receipt.bookingId}/resend`, {}, { headers: authHeaders() });
    alert('Receipt resent');
  };

  // ESC closes the receipt modal
  React.useEffect(() => {
    if (!receipt) return;
    const onKey = (e) => e.key === 'Escape' && setReceipt(null);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [receipt]);

  const title = data.tour ? `${data.tour.name} — Bookings` : 'Bookings';
  const modalTitleId = 'receipt-modal-title';

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{title}</h1>

      <div className="overflow-x-auto rounded-2xl border border-token">
        <table className="min-w-full text-sm">
          <caption className="sr-only">Individual bookings for this tour</caption>
          <thead className="brand-surface">
            <tr>
              <th scope="col" className="px-4 py-3 text-left">Customer</th>
              <th scope="col" className="px-4 py-3 text-left">Email</th>
              <th scope="col" className="px-4 py-3 text-left">Date</th>
              <th scope="col" className="px-4 py-3 text-right">Seats</th>
              <th scope="col" className="px-4 py-3 text-left">Payment</th>
              <th scope="col" className="px-4 py-3 text-right">Total</th>
              <th scope="col" className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-4 py-6 text-center" colSpan={7} role="status" aria-busy="true">Loading…</td>
              </tr>
            ) : !data.items.length ? (
              <tr>
                <td className="px-4 py-6 text-center" colSpan={7}>No bookings.</td>
              </tr>
            ) : (
              data.items.map(b => (
                <tr key={b.id} className="border-t border-token">
                  <td className="px-4 py-3">{b.customer}</td>
                  <td className="px-4 py-3">{b.email}</td>
                  <td className="px-4 py-3">{b.bookingDate}</td>
                  <td className="px-4 py-3 text-right">{b.seats}</td>
                  <td className="px-4 py-3">{b.paymentType}</td>
                  <td className="px-4 py-3 text-right">£{Number(b.totalPrice).toFixed(2)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      className="px-3 py-1 border rounded"
                      onClick={() => openReceipt(b.id)}
                      aria-label={`View receipt for ${b.customer}`}
                    >
                      Receipt
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pager {...data} onPageChange={(p) => load(p)} />

      {/* receipt modal */}
      {receipt && (
        <div
          className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4"
          onClick={(e) => { if (e.target === e.currentTarget) setReceipt(null); }}
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalTitleId}
        >
          <div className="elevated rounded-2xl w-full max-w-lg border border-token shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3 border-b">
              <div id={modalTitleId} className="font-semibold">Receipt preview</div>
              <button type="button" className="text-xl leading-none" onClick={() => setReceipt(null)} aria-label="Close">×</button>
            </div>
            {/* HTML  server output */}
            <div className="p-4 prose prose-sm max-w-none" dangerouslySetInnerHTML={{ __html: receipt.html }} />
            <div className="px-4 py-3 border-t flex justify-between items-center">
              <div className="text-sm text-muted">To: {receipt.email}</div>
              <div className="flex gap-2">
                <button type="button" className="px-3 py-1 border rounded" onClick={resend}>Resend</button>
                <button type="button" className="px-3 py-1 border rounded" onClick={() => setReceipt(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// pager below the table
function Pager({ page, pageSize, total, onPageChange }) {
  const maxPage = Math.max(1, Math.ceil((total || 0) / (pageSize || 10)));
  return (
    <div className="flex items-center justify-between text-sm">
      <div className="text-muted" aria-live="polite">Page {page} of {maxPage}</div>
      <div className="flex gap-2">
        <button
          type="button"
          className="px-3 py-1 border rounded"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          Prev
        </button>
        <button
          type="button"
          className="px-3 py-1 border rounded"
          disabled={page >= maxPage}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          Next
        </button>
      </div>
    </div>
  );
}
