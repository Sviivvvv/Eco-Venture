import React, { useState, useContext, useEffect } from "react";
import { useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import ImageGallery from "../components/ImageGallery.jsx";
import { AuthStore } from "../auth/AuthProvider.jsx";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";

// date > "Month D, YYYY" (fallbacks to raw or TBA)
const fmtDate = (val) => {
  if (!val) return "TBA";
  const d = new Date(val);
  return Number.isNaN(d.getTime())
    ? String(val)
    : new Intl.DateTimeFormat(undefined, { year: "numeric", month: "long", day: "numeric" }).format(d);
};

export default function TourDetail() {
  const { id } = useParams();
  const { user } = useContext(AuthStore);

  // load tour
  const tourQ = useQuery({
    queryKey: ["tour", id],
    enabled: !!id,
    queryFn: async () => (await axios.get(`${API}/tours/${id}`)).data,
  });

  // default date > tour start (once loaded)
  const [date, setDate] = useState("");
  useEffect(() => {
    if (!date && tourQ.data?.startDate) setDate(String(tourQ.data.startDate).slice(0, 10));
  }, [tourQ.data?.startDate, date]);

  // availability for selected date
  const availQ = useQuery({
    queryKey: ["availability", id, date],
    enabled: !!id && !!date,
    queryFn: async () =>
      (await axios.get(`${API}/tours/${id}/availability`, { params: { date } })).data,
  });

  // seats input (string to allow empty state while typing)
  const [seats, setSeats] = useState("1");

  // safe defaults to avoid crashes before data arrives
  const t =
    tourQ.data ?? {
      name: "",
      description: "",
      category: "",
      location: "",
      price: 0,
      startDate: "",
      endDate: "",
      availableSlots: 0,
      imageUrl: "",
      images: [],
    };

  // gallery sources (cover first)
  const images = Array.isArray(t.images) ? t.images : [t.imageUrl].filter(Boolean);

  // live availability numbers
  const remaining = Math.max(Number(availQ.data?.slotsRemaining ?? 0), 0);
  const isAvailReady = !!date && !availQ.isPending && availQ.data !== undefined;

  // change seats when availability changes
  useEffect(() => {
    if (!isAvailReady) return;
    const n = Math.floor(Number(seats || 0));
    const clamped = Math.max(1, Math.min(n || 1, Math.max(remaining, 1)));
    setSeats(String(clamped));
  }, [isAvailReady, remaining]); // keep controlled and valid

  const seatsNum = Math.max(1, Math.min(Math.floor(Number(seats || 0)) || 1, Math.max(remaining, 1)));
  const leftAfter = Math.max(remaining - seatsNum, 0);

  // shared style for the beige info boxes
  const beigeCard = "rounded-lg border border-token p-3 bg-[#F3EBDD] text-[#5E3A1F]";

  return (
    <article className="space-y-8">
      <div className="grid md:grid-cols-2 gap-6">
        <div>
          {images.length ? (
            <ImageGallery cover={images[0]} images={images.slice(1)} title={t.name} />
          ) : (
            <div className="aspect-video rounded-xl panel border border-token flex items-center justify-center">
              <span className="text-muted">No image</span>
            </div>
          )}
        </div>

        {/*  info column */}
        <div className="space-y-4 brand-surface rounded-2xl p-6">
          <h1 className="text-3xl font-bold">
            {t.name || (tourQ.isPending ? "Loading…" : "Tour")}
          </h1>

          {/* quick stats */}
          <div className="grid sm:grid-cols-2 gap-3">
            <div className={beigeCard}>
              <div className="text-xs uppercase tracking-wide opacity-70">Category</div>
              <div className="mt-1 font-medium">{t.category || (tourQ.isPending ? "…" : "—")}</div>
            </div>
            <div className={beigeCard}>
              <div className="text-xs uppercase tracking-wide opacity-70">Location</div>
              <div className="mt-1 font-medium">{t.location || (tourQ.isPending ? "…" : "TBA")}</div>
            </div>
            <div className={beigeCard}>
              <div className="text-xs uppercase tracking-wide opacity-70">Date window</div>
              <div className="mt-1 font-medium">
                {fmtDate(t.startDate)} – {fmtDate(t.endDate)}
              </div>
            </div>
            <div className={beigeCard}>
              <div className="text-xs uppercase tracking-wide opacity-70">Price</div>
              <div className="mt-1 font-medium">£{Number(t.price).toFixed(2)}</div>
            </div>
          </div>

          {/* availability */}
          <div className={`${beigeCard} !rounded-xl`}>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-medium">Availability (selected date):</span>
              <span className="text-sm" aria-live="polite">
                {date
                  ? (isAvailReady ? (<><b>{remaining}</b> seat{remaining === 1 ? "" : "s"} available</>) : "Checking…")
                  : "Pick a date below"}
              </span>
            </div>
            <div className="text-sm mt-1" aria-live="polite" aria-atomic="true">
              {isAvailReady && (
                <>
                  After selecting <b>{seatsNum}</b> seat{seatsNum === 1 ? "" : "s"}: <b>{leftAfter}</b> left
                </>
              )}
            </div>
          </div>

          {/* description */}
          <div className={`${beigeCard} !rounded-xl`}>
            <h3 className="text-lg font-semibold mb-1">About this tour</h3>
            <p className="mt-1">
              {t.description?.trim() ||
                (tourQ.isPending ? "Loading description…" : "Description coming soon.")}
            </p>
          </div>
        </div>
      </div>

      {/* booking panel */}
      <section className="rounded-xl panel border border-token p-5">
        <h2 className="text-xl font-semibold mb-3">Choose your date & seats</h2>

        <div className="grid sm:grid-cols-4 gap-3 items-end">
          <label className="block">
            <span className="text-sm">Date</span>
            <input
              type="date"
              className="mt-1 rounded px-3 py-2 w-full"
              min={t.startDate ? String(t.startDate).slice(0, 10) : ""}
              max={t.endDate ? String(t.endDate).slice(0, 10) : ""}
              value={date || ""}
              onChange={(e) => setDate(e.target.value)}
              required
            />
            <div className="text-xs text-muted mt-1" aria-live="polite">
              {!date ? "Pick a date" : isAvailReady ? `Remaining: ${remaining}` : "Checking availability…"}
            </div>
          </label>

          <div className="text-sm">
            Price per seat <b>£{Number(t.price).toFixed(2)}</b>
          </div>

          <label className="block">
            <span className="text-sm">Seats</span>
            <input
              type="number"
              inputMode="numeric"
              min="1"
              max={Math.max(remaining, 1)}
              className="mt-1 rounded px-3 py-2 w-full"
              value={seats}
              onChange={(e) => {
                const v = e.target.value;
                if (v === "") { setSeats(""); return; } // allow clearing
                const n = Math.floor(Number(v));
                if (Number.isNaN(n)) return;
                const clamped = Math.max(1, Math.min(n, Math.max(remaining, 1)));
                setSeats(String(clamped));
              }}
              onBlur={() => {
                const n = Math.floor(Number(seats || 0));
                const clamped = Math.max(1, Math.min(n || 1, Math.max(remaining, 1)));
                setSeats(String(clamped));
              }}
              required
              disabled={!isAvailReady || remaining <= 0}
            />
            <div className="text-xs text-muted mt-1" aria-live="polite" aria-atomic="true">
              {isAvailReady ? `Left after selection: ${leftAfter}` : "—"}
            </div>
          </label>

          {user ? (
            <button
              className="px-4 py-2 rounded btn-cta"
              disabled={!isAvailReady || remaining <= 0 || !date || seats === ""}
              onClick={() => {
                const url = `/checkout?tourId=${id}&date=${encodeURIComponent(date)}&seats=${seatsNum}`;
                window.location.href = url; // navigate with selected params
              }}
            >
              Continue to checkout
            </button>
          ) : (
            (() => {
              const redirectUrl = `/checkout?tourId=${id}&date=${encodeURIComponent(date)}&seats=${seatsNum}`;
              return (
                <a
                  className="px-4 py-2 rounded btn-cta text-center"
                  href={`/login?redirect=${encodeURIComponent(redirectUrl)}`}
                >
                  Login to book
                </a>
              );
            })()
          )}
        </div>
      </section>

      {/* simple tips */}
      <section className="rounded-xl panel border border-token p-5">
        <h2 className="text-xl font-semibold mb-3">Good to know</h2>
        <ul className="list-disc pl-5 text-sm space-y-1">
          <li>Small groups, led by certified guides.</li>
          <li>Bring water, weather-appropriate clothing and sturdy shoes.</li>
          <li>Exact meeting point is shared in your email after booking.</li>
          <li>Free changes up to 72 hours before your selected date.</li>
        </ul>
      </section>
    </article>
  );
}
