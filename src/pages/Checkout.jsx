import React from "react";
import { useSearchParams, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import { AuthStore } from "../auth/AuthProvider.jsx";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";

/* ensure YYYY-MM-DD  */
const toYMD = (val) => {
  if (!val) return "";
  if (val instanceof Date && !isNaN(val)) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, "0");
    const d = String(val.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  const s = String(val);
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const dt = new Date(s);
  if (isNaN(dt)) return "";
  return toYMD(dt);
};

export default function Checkout() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const loc = useLocation();
  const { user, loading } = React.useContext(AuthStore);
  const qc = useQueryClient();

  const tourId = Number(sp.get("tourId") || 0);
  const initSeats = Math.max(1, Number(sp.get("seats") || 1));
  const initDate = sp.get("date") || "";
  const isMissingTour = !tourId;

  // redirect to login if not signed in
  React.useEffect(() => {
    if (!loading && !user) {
      const redirect = encodeURIComponent(loc.pathname + loc.search);
      nav(`/login?redirect=${redirect}`, { replace: true });
    }
  }, [loading, user, nav, loc.pathname, loc.search]);

  // tour info
  const tourQ = useQuery({
    queryKey: ["tour", tourId],
    enabled: !!tourId,
    queryFn: async () => (await axios.get(`${API}/tours/${tourId}`)).data,
  });

  // selected date state (default to tour start)
  const [date, setDate] = React.useState(initDate);
  React.useEffect(() => {
    if (!date && tourQ.data?.startDate) setDate(toYMD(tourQ.data.startDate));
  }, [date, tourQ.data?.startDate]);

  // availability for the chosen date
  const availQ = useQuery({
    queryKey: ["availability", tourId, date],
    enabled: !!tourId && !!date,
    queryFn: async () =>
      (await axios.get(`${API}/tours/${tourId}/availability`, { params: { date } })).data,
  });

  // saved cards for the current user
  const pmQ = useQuery({
    queryKey: ["paymentMethods"],
    enabled: !!user,
    queryFn: async () =>
      (await axios.get(`${API}/payment-methods`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      })).data,
  });

  // form state
  const [seats, setSeats] = React.useState(initSeats);
  const [email, setEmail] = React.useState("");
  const [payType, setPayType] = React.useState("pay_on_site");
  const [pmId, setPmId] = React.useState(null);
  const [err, setErr] = React.useState("");

  
  React.useEffect(() => {
    if (user && !email) setEmail(`${user.username}@example.com`);
  }, [user, email]);

  const t = tourQ.data ?? { name: "", price: 0, startDate: "", endDate: "", location: "" };

  const remaining = Math.max(Number(availQ.data?.slotsRemaining ?? 0), 0);
  const isAvailReady = !!date && !availQ.isPending && availQ.data !== undefined;
  const isLoading = tourQ.isPending || availQ.isPending;

  // clamp seats when availability loads/changes
  React.useEffect(() => {
    if (!isAvailReady) return;
    setSeats((s) => Math.max(1, Math.min(s, Math.max(remaining, 1))));
  }, [isAvailReady, remaining]);

  const total = Number(t.price) * Number(seats || 0);

  // create booking
  const createBooking = useMutation({
    mutationFn: async () => {
      setErr("");
      const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
      const payload = {
        tourId,
        seats: Number(seats),
        bookingDate: date,
        contactEmail: email,
        paymentType: payType,
        paymentMethodId: payType === "card" ? pmId : null,
      };
      return (await axios.post(`${API}/bookings`, payload, { headers })).data;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["availability", tourId, date] });
      nav("/account", { replace: true });
    },
    onError: (e) => setErr(e?.response?.data?.error || "Booking failed"),
  });

  // save a new card quickly from checkout
  const saveCard = async (e) => {
    e.preventDefault();
    setErr("");
    const form = e.currentTarget;
    const body = {
      nameOnCard: form.nameOnCard.value,
      cardNumber: form.cardNumber.value,
      expMonth: Number(form.expMonth.value),
      expYear: Number(form.expYear.value),
      cvc: form.cvc.value,
    };
    try {
      const headers = { Authorization: `Bearer ${localStorage.getItem("token")}` };
      await axios.post(`${API}/payment-methods`, body, { headers });
      pmQ.refetch();
      form.reset();
    } catch (err) {
      setErr(err?.response?.data?.error || "Card save failed");
    }
  };

  return (
    <div className="grid lg:grid-cols-3 gap-6">
      {/*  booking form */}
      <section className="lg:col-span-2 panel border border-token rounded-2xl p-5">
        <h1 className="text-2xl font-semibold mb-4">Checkout</h1>

        {isMissingTour && (
          <div className="mb-4 text-red-600">Missing tour information. Go back and select a tour.</div>
        )}

        <div className="mb-1 text-sm text-muted">
          Tour: <b>{t.name || (isLoading ? "Loading…" : "—")}</b>
        </div>
        <div className="mb-4 text-sm text-muted">
          Location: <b>{t.location || (isLoading ? "Loading…" : "TBA")}</b>
        </div>

        {err && <div className="mb-3 text-red-600">{err}</div>}

        <form
          className="space-y-4"
          onSubmit={(e) => { e.preventDefault(); createBooking.mutate(); }}
        >
          {/* date / seats / pricing */}
          <div className="grid sm:grid-cols-4 gap-4 items-end">
            <label className="block">
              <div className="text-sm mb-1">Date</div>
              <input
                type="date"
                min={toYMD(t.startDate)}
                max={toYMD(t.endDate)}
                value={date || ""}
                onChange={(e) => setDate(e.target.value)}
                className="rounded px-3 py-2 w-full"
                required
              />
              <div className="text-xs text-muted mt-1" aria-live="polite">
                {!date ? "Pick a date" : isAvailReady ? `Remaining: ${remaining}` : "Checking availability…"}
              </div>
            </label>

            <div>
              <div className="text-sm mb-1">Seats</div>
              <div className="inline-flex items-stretch border border-token rounded overflow-hidden">
                <button
                  type="button"
                  className="px-3 select-none"
                  onClick={() => setSeats((s) => Math.max(1, s - 1))}
                  disabled={isLoading || seats <= 1}
                  aria-label="Decrease seats"
                >
                  -
                </button>
                <input
                  type="number"
                  min="1"
                  max={Math.max(remaining, 1)}
                  value={seats}
                  onChange={(e) =>
                    setSeats(Math.max(1, Math.min(Number(e.target.value || 1), Math.max(remaining, 1))))
                  }
                  className="px-3 py-2 w-16 text-center"
                  required
                  disabled={isLoading || remaining <= 0 || isMissingTour || !date}
                  inputMode="numeric"
                />
                <button
                  type="button"
                  className="px-3 select-none"
                  onClick={() => setSeats((s) => Math.min(Math.max(remaining, 1), s + 1))}
                  disabled={isLoading || seats >= remaining}
                  aria-label="Increase seats"
                >
                  +
                </button>
              </div>
            </div>

            <div>
              <div className="text-sm mb-1">Price per seat</div>
              <div className="text-lg">£{Number(t.price).toFixed(2)}</div>
            </div>

            <div>
              <div className="text-sm mb-1">Total</div>
              <div className="text-lg font-semibold">£{total.toFixed(2)}</div>
            </div>
          </div>

          {/* email */}
          <label className="block">
            <span className="text-sm">Email for receipt</span>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="rounded px-3 py-2 w-full"
              autoComplete="email"
              required
              disabled={isMissingTour}
            />
          </label>

          {/* payment choice */}
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold">Payment</legend>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="pay"
                checked={payType === "pay_on_site"}
                onChange={() => setPayType("pay_on_site")}
              />
              <span>Pay on site</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="radio"
                name="pay"
                checked={payType === "card"}
                onChange={() => setPayType("card")}
              />
              <span>Card (saved)</span>
            </label>

            {payType === "card" && (
              <div className="rounded border border-token p-3">
                {pmQ.isPending ? (
                  <p>Loading cards…</p>
                ) : pmQ.data?.length ? (
                  <div className="grid sm:grid-cols-2 gap-2">
                    {pmQ.data.map((pm) => (
                      <label key={pm.id} className="flex items-center gap-2 rounded border border-token p-2">
                        <input
                          type="radio"
                          name="pm"
                          checked={pmId === pm.id}
                          onChange={() => setPmId(pm.id)}
                        />
                        <span className="text-sm">
                          {pm.brand} •••• {pm.last4} (exp {pm.expMonth}/{pm.expYear})
                        </span>
                      </label>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted">No saved cards yet. Add one in Account or below.</p>
                )}
              </div>
            )}
          </fieldset>

          {/* submit */}
          <div className="flex items-center justify-between pt-2">
            <div className="text-sm text-muted">You’ll receive an email receipt.</div>
            <button
              className="px-4 py-2 rounded btn-cta"
              disabled={isLoading || remaining <= 0 || isMissingTour || !date}
            >
              Confirm booking
            </button>
          </div>
        </form>
      </section>

      {/*  add card */}
      <aside className="panel border border-token rounded-2xl p-5">
        <h2 className="text-lg font-semibold mb-3">Add a new card</h2>
        <form className="space-y-3" onSubmit={saveCard}>
          <input
            name="nameOnCard"
            className="rounded px-3 py-2 w-full"
            placeholder="Name on card"
            autoComplete="cc-name"
            required
          />
          <input
            name="cardNumber"
            className="rounded px-3 py-2 w-full"
            placeholder="Card number"
            inputMode="numeric"
            autoComplete="cc-number"
            required
          />
          <div className="grid grid-cols-3 gap-3">
            <input
              name="expMonth"
              className="rounded px-3 py-2 w-full"
              placeholder="MM"
              inputMode="numeric"
              autoComplete="cc-exp-month"
              required
            />
            <input
              name="expYear"
              className="rounded px-3 py-2 w-full"
              placeholder="YYYY"
              inputMode="numeric"
              autoComplete="cc-exp-year"
              required
            />
            <input
              name="cvc"
              className="rounded px-3 py-2 w-full"
              placeholder="CVC"
              inputMode="numeric"
              autoComplete="cc-csc"
              required
            />
          </div>
          <button className="px-4 py-2 rounded border">Save card</button>
        </form>
      </aside>
    </div>
  );
}
