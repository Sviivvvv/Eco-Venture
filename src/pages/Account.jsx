import React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { AuthStore } from "../auth/AuthProvider.jsx";
import { Link } from "react-router-dom";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
// build absolute URLs for /storage/* paths
const FILE_BASE = (API || "").replace(/\/api\/?$/, "");
const toPublicUrl = (p) =>
  !p ? "" : /^https?:\/\//i.test(p) ? p : p.startsWith("/") ? `${FILE_BASE}${p}` : `${FILE_BASE}/${p}`;

// date helpers for UI
const fmtDate = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime())
    ? String(val)
    : new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric" }).format(d);
};
const fmtDateTime = (val) => {
  if (!val) return "—";
  const d = new Date(val);
  return Number.isNaN(d.getTime())
    ? String(val)
    : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(d);
};

export default function Account() {
  const { user } = React.useContext(AuthStore);
  const qc = useQueryClient();

  const [page, setPage] = React.useState(1);
  const [categoryId, setCategoryId] = React.useState("all");

  // categories for filter
  const catsQ = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await axios.get(`${API}/categories`)).data,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // bookings list 
  const bookingsQ = useQuery({
    queryKey: ["meBookings", page, categoryId],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: String(page),
        pageSize: "6",
        ...(categoryId !== "all" ? { categoryId } : {}),
      });
      return (
        await axios.get(`${API}/me/bookings?${params.toString()}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        })
      ).data;
    },
    keepPreviousData: true,
    refetchOnWindowFocus: false,
  });

  // payment methods
  const pmQ = useQuery({
    queryKey: ["paymentMethods"],
    queryFn: async () =>
      (
        await axios.get(`${API}/payment-methods`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        })
      ).data,
    refetchOnWindowFocus: false,
  });

  // cancel booking and refresh list
  const cancelMut = useMutation({
    mutationFn: async (id) =>
      (
        await axios.delete(`${API}/bookings/${id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        })
      ).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["meBookings"] }),
  });

  // add card form state
  const [savingPM, setSavingPM] = React.useState(false);
  const [pmError, setPmError] = React.useState("");

  // submit handler for add card
  const addPM = async (e) => {
    e.preventDefault();
    setSavingPM(true);
    setPmError("");

    const f = e.currentTarget;
    const payload = {
      nameOnCard: f.nameOnCard.value,
      cardNumber: f.cardNumber.value,
      expMonth: Number(f.expMonth.value),
      expYear: Number(f.expYear.value),
      cvc: f.cvc.value,
    };

    try {
      await axios.post(`${API}/payment-methods`, payload, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        withCredentials: true,
      });
      f.reset();
      pmQ.refetch();
    } catch (err) {
      const status = err?.response?.status;
      const apiMsg = err?.response?.data?.error;
      const msg =
        apiMsg ||
        (status === 409 ? "This card already exists" :
         status === 400 ? "Invalid card details" :
         "Failed to save card");
      setPmError(msg);
      // fire a toast via socket handler if server emits pm:error
    } finally {
      setSavingPM(false);
    }
  };

  // edit modal state
  const [editing, setEditing] = React.useState(null);
  const totalPages = Math.max(1, Math.ceil((bookingsQ.data?.total || 0) / (bookingsQ.data?.pageSize || 6)));

  return (
    <div className="space-y-8">
      {/* header + filter */}
      <header className="panel border border-token rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center gap-4 sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold leading-tight">My Account</h1>
          <p className="text-sm text-muted">Signed in as <b>{user?.username}</b></p>
        </div>
        <div className="flex items-center gap-2 sm:ml-auto">
          <label htmlFor="cat" className="text-sm">Filter by category:</label>
          <select
            id="cat"
            className="rounded px-3 py-2"
            value={categoryId}
            onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}
          >
            <option value="all">All</option>
            {catsQ.data?.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </header>

      {/* bookings list */}
      <section className="panel border border-token rounded-2xl p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-xl font-semibold">My bookings</h2>
          <div className="text-sm text-muted" aria-live="polite">
            Page {bookingsQ.data?.page || 1} of {totalPages}
          </div>
        </div>

        {bookingsQ.isPending ? (
          <p role="status" aria-busy="true">Loading bookings…</p>
        ) : (bookingsQ.data?.items || []).length === 0 ? (
          <p>No bookings yet. <Link to="/" className="underline">Find a tour</Link></p>
        ) : (
          <div className="grid md:grid-cols-2 gap-4">
            {bookingsQ.data.items.map((it) => (
              <article key={it.id} className="rounded-xl border border-token panel overflow-hidden">
                <div className="flex gap-3 p-3">
                  <img
                    src={toPublicUrl(it.imageUrl)}
                    alt={`${it.tourName} cover`}
                    className="w-24 h-24 object-cover rounded-lg ring-1 ring-[color:var(--border)]"
                    width="96"
                    height="96"
                    loading="lazy"
                    decoding="async"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{it.tourName}</div>
                    <div className="text-xs text-muted mb-1">{it.category} • booked {fmtDateTime(it.bookedAt)}</div>

                    <div className="text-sm"><span className="text-muted">Date:</span> <b>{fmtDate(it.bookingDate)}</b></div>
                    <div className="text-sm"><span className="text-muted">Window:</span> {fmtDate(it.tourStartDate)} – {fmtDate(it.tourEndDate)}</div>
                    <div className="text-sm">
                      <span className="text-muted">Seats:</span> <b>{it.seats}</b>
                      <span className="mx-2">•</span>
                      <span className="text-muted">Total:</span> <b>£{Number(it.totalPrice).toFixed(2)}</b>
                    </div>
                    {it.location && <div className="text-sm"><span className="text-muted">Location:</span> {it.location}</div>}
                  </div>
                </div>

                <div className="px-3 pb-3 flex flex-wrap gap-2">
                  <Link to={`/tour/${it.tourId}`} className="px-3 py-1 rounded border">View tour</Link>
                  <button type="button" className="px-3 py-1 rounded border" onClick={() => setEditing(it)}>Edit</button>
                  <button
                    type="button"
                    className="px-3 py-1 rounded border border-red-400 text-red-600"
                    onClick={() => { if (confirm("Cancel this booking?")) cancelMut.mutate(it.id); }}
                  >
                    Cancel
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            className="px-3 py-1 rounded border"
            disabled={(bookingsQ.data?.page || 1) <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            aria-label="Previous page"
          >
            Prev
          </button>
          <button
            type="button"
            className="px-3 py-1 rounded border"
            disabled={(bookingsQ.data?.page || 1) >= totalPages}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Next page"
          >
            Next
          </button>
        </div>
      </section>

      {/* saved cards */}
      <section className="panel border border-token rounded-2xl p-5">
        <h2 className="text-xl font-semibold mb-3">Payment methods</h2>

        {pmQ.isPending ? (
          <p role="status" aria-busy="true">Loading cards…</p>
        ) : (pmQ.data || []).length === 0 ? (
          <p className="text-sm text-muted mb-3">No saved cards.</p>
        ) : (
          <div className="grid sm:grid-cols-2 gap-3 mb-4">
            {pmQ.data.map((pm) => <PaymentCard key={pm.id} pm={pm} />)}
          </div>
        )}

        <h3 className="font-medium mb-2">Add new card</h3>
        <form className="grid md:grid-cols-2 gap-3" onSubmit={addPM}>
          <input name="nameOnCard" className="rounded px-3 py-2 w-full" placeholder="Name on card" autoComplete="cc-name" required />
          <input name="cardNumber" className="rounded px-3 py-2 w-full" placeholder="Card number" inputMode="numeric" autoComplete="cc-number" required />
          <input name="expMonth" className="rounded px-3 py-2 w-full" placeholder="MM" inputMode="numeric" autoComplete="cc-exp-month" required />
          <input name="expYear" className="rounded px-3 py-2 w-full" placeholder="YYYY" inputMode="numeric" autoComplete="cc-exp-year" required />
          <input name="cvc" className="rounded px-3 py-2 w-full md:col-span-2" placeholder="CVC" inputMode="numeric" autoComplete="cc-csc" required />
          <div className="md:col-span-2 flex items-center gap-3">
            <button type="submit" className="px-4 py-2 rounded border" disabled={savingPM}>
              {savingPM ? "Saving…" : "Save card"}
            </button>
            {pmError && <span className="text-red-600 text-sm">{pmError}</span>}
          </div>
        </form>
      </section>

      {editing && (
        <EditBookingModal
          booking={editing}
          onClose={() => setEditing(null)}
          onSaved={() => { qc.invalidateQueries({ queryKey: ["meBookings"] }); setEditing(null); }}
        />
      )}
    </div>
  );
}

function PaymentCard({ pm }) {
  const qc = useQueryClient();
  // delete card and refresh list
  const delPM = useMutation({
    mutationFn: async () =>
      (
        await axios.delete(`${API}/payment-methods/${pm.id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        })
      ).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ["paymentMethods"] }),
  });

  return (
    <div className="rounded border border-token p-3 flex items-center justify-between">
      <div className="text-sm">
        <div>{pm.brand} •••• {pm.last4}</div>
        <div className="text-muted">exp {pm.expMonth}/{pm.expYear}</div>
      </div>
      <button type="button" className="px-3 py-1 rounded border" onClick={() => delPM.mutate()}>
        Delete
      </button>
    </div>
  );
}

function EditBookingModal({ booking, onClose, onSaved }) {
  const qc = useQueryClient();
  const [seats, setSeats] = React.useState(booking.seats);
  const [date, setDate] = React.useState(booking.bookingDate ? String(booking.bookingDate).slice(0, 10) : "");
  const [email, setEmail] = React.useState(booking.contactEmail || "");
  const [payType, setPayType] = React.useState(booking.paymentType || "pay_on_site");
  const [pmId, setPmId] = React.useState(null);
  const [err, setErr] = React.useState("");

  // close on Esc
  React.useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  // availability for chosen date
  const availQ = useQuery({
    queryKey: ["availability", booking.tourId, date],
    enabled: !!date,
    queryFn: async () =>
      (await axios.get(`${API}/tours/${booking.tourId}/availability`, { params: { date } })).data,
    refetchOnWindowFocus: false,
  });

  // saved cards for selection
  const pmQ = useQuery({
    queryKey: ["paymentMethods"],
    queryFn: async () =>
      (
        await axios.get(`${API}/payment-methods`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        })
      ).data,
    refetchOnWindowFocus: false,
  });

  const remaining = Math.max(Number(availQ.data?.slotsRemaining ?? 0), 0);
  const sameDate = date && booking.bookingDate && date === String(booking.bookingDate).slice(0, 10);
  const maxAllowed = Math.max(1, remaining + (sameDate ? booking.seats : 0));

  // save changes
  const saveMut = useMutation({
    mutationFn: async () => {
      setErr("");
      const body = {
        seats: Number(seats),
        bookingDate: date,
        contactEmail: email,
        paymentType: payType,
        ...(payType === "card" && pmId ? { paymentMethodId: pmId } : {}),
      };
      return (
        await axios.put(`${API}/bookings/${booking.id}`, body, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        })
      ).data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["meBookings"] });
      qc.invalidateQueries({ queryKey: ["availability", booking.tourId, date] });
      onSaved();
    },
    onError: (e) => setErr(e?.response?.data?.error || "Update failed"),
  });

  const modalTitleId = "edit-booking-title";

  return (
    <div
      className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby={modalTitleId}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="elevated rounded-xl w-full max-w-lg p-5">
        <div className="flex items-center justify-between mb-3">
          <h3 id={modalTitleId} className="text-lg font-semibold">Edit booking</h3>
          <button type="button" className="px-2 py-1 rounded border" onClick={onClose} aria-label="Close">Close</button>
        </div>

        {err && <div className="mb-3 text-red-600">{err}</div>}
        <div className="text-sm text-muted mb-3">{booking.tourName} • {booking.category}</div>

        <form
          className="space-y-3"
          onSubmit={(e) => { e.preventDefault(); saveMut.mutate(); }}
        >
          <label className="block">
            <span className="text-sm">Date</span>
            <input
              type="date"
              min={booking.tourStartDate ? String(booking.tourStartDate).slice(0, 10) : ""}
              max={booking.tourEndDate ? String(booking.tourEndDate).slice(0, 10) : ""}
              value={date || ""}
              onChange={(e) => setDate(e.target.value)}
              className="rounded px-3 py-2 w-full"
              required
            />
            <div className="text-xs text-muted mt-1" aria-live="polite">
              {availQ.isPending ? "Checking availability…" : `Remaining: ${remaining}${sameDate ? ` (+your ${booking.seats})` : ""}`}
            </div>
          </label>

          <label className="block">
            <span className="text-sm">Seats</span>
            <input
              type="number"
              min="1"
              max={maxAllowed}
              value={seats}
              onChange={(e) => setSeats(Math.max(1, Math.min(Number(e.target.value || 1), maxAllowed)))}
              className="rounded px-3 py-2 w-full"
              required
              disabled={availQ.isPending}
            />
            <div className="text-xs text-muted mt-1" aria-live="polite">
              {availQ.isPending ? "Checking availability…" : `You can book up to ${maxAllowed} seat(s).`}
            </div>
          </label>

          <label className="block">
            <span className="text-sm">Email for receipt</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded px-3 py-2 w-full"
              autoComplete="email"
              required
            />
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Payment</legend>
            <label className="flex items-center gap-2">
              <input type="radio" name="paytype" checked={payType === "pay_on_site"} onChange={() => setPayType("pay_on_site")} />
              <span>Pay on site</span>
            </label>
            <label className="flex items-center gap-2">
              <input type="radio" name="paytype" checked={payType === "card"} onChange={() => setPayType("card")} />
              <span>Card (saved)</span>
            </label>

            {payType === "card" && (
              <div className="rounded border border-token p-3">
                {pmQ.isPending ? (
                  <p role="status" aria-busy="true">Loading cards…</p>
                ) : pmQ.data?.length ? (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {pmQ.data.map((pm) => (
                      <label key={pm.id} className="flex items-center gap-2 rounded border border-token p-2">
                        <input type="radio" name="pm" checked={pmId === pm.id} onChange={() => setPmId(pm.id)} />
                        <span className="text-sm">{pm.brand} •••• {pm.last4} (exp {pm.expMonth}/{pm.expYear})</span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted">No saved cards yet. Add one in Account.</p>
                )}
              </div>
            )}
          </fieldset>

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" className="px-4 py-2 rounded border" onClick={onClose}>Cancel</button>
            <button className="px-4 py-2 rounded btn-cta" disabled={saveMut.isPending}>
              {saveMut.isPending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
