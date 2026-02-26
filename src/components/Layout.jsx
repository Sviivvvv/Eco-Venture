import React from "react";
import NavBar from "./NavBar.jsx";
import Footer from "./Footer.jsx";
import { Outlet } from "react-router-dom";
import { io } from "socket.io-client";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const SOCKET_URL = (API || "").replace(/\/api\/?$/, "");

/* small toast box (auto-hide, pausable on hover) */
function Toast({ n, onClose }) {
  const [hover, setHover] = React.useState(false);
  const [entered, setEntered] = React.useState(false);
  const [leaving, setLeaving] = React.useState(false);

  React.useEffect(() => {
    const t = setTimeout(() => setEntered(true), 10);
    return () => clearTimeout(t);
  }, []);

  React.useEffect(() => {
    if (hover || leaving) return;
    const t = setTimeout(() => startClose(), 4000);
    return () => clearTimeout(t);
  }, [hover, leaving]);

  const startClose = () => {
    setLeaving(true);
    setEntered(false);
    setTimeout(onClose, 180);
  };

  return (
    <div
      className={[
        "elevated border border-token rounded-lg shadow-lg px-3 py-2 w-64 sm:w-72 max-w-[90vw]",
        "flex items-start gap-2 transition-all duration-200 ease-out",
        entered && !leaving ? "opacity-100 translate-y-0" : "opacity-0 -translate-y-2",
      ].join(" ")}
      style={{ borderLeft: "4px solid var(--brand)" }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="currentColor"
          style={{ color: "var(--brand)" }}
          d="M12 22a2 2 0 0 0 2-2h-4a2 2 0 0 0 2 2m6-6v-5a6 6 0 0 0-5-5.91V4a1 1 0 0 0-2 0v1.09A6 6 0 0 0 6 11v5l-2 2v1h16v-1z"
        />
      </svg>
      <div className="flex-1">
        {n.href ? (
          <a href={n.href} className="text-sm font-semibold hover:underline">
            {n.msg}
          </a>
        ) : (
          <div className="text-sm font-semibold">{n.msg}</div>
        )}
      </div>
      <button
        className="text-muted hover:text-[var(--text)] leading-none"
        onClick={startClose}
        aria-label="Dismiss"
        title="Dismiss"
        type="button"
      >
        x
      </button>
    </div>
  );
}

export default function Layout() {
  const [notifs, setNotifs] = React.useState([]);

  // socket connection + event wiring
  React.useEffect(() => {
    const s = io(SOCKET_URL, {
      path: "/socket.io",
      transports: ["websocket", "polling"], // prefer WS
      withCredentials: true,
      timeout: 10000,
      reconnection: true,
      reconnectionAttempts: 10,
      autoConnect: true,
    });

    // simple dedupe window to avoid double toasts
    const recent = new Map();
    const push = (msg, href) => {
      const key = `${msg}|${href || ""}`;
      const now = Date.now();
      for (const [k, t] of recent) if (t < now) recent.delete(k);
      if (recent.has(key)) return;
      recent.set(key, now + 2000);
      const id = Math.random().toString(36).slice(2);
      setNotifs((arr) => {
        const next = [...arr, { id, msg, href }];
        return next.length > 3 ? next.slice(next.length - 3) : next;
      });
    };

    const authNow = () => {
      const token = localStorage.getItem("token") || "";
      if (token) s.emit("auth", token);
    };
    s.on("connect", authNow);
    s.on("reconnect", authNow);
    s.on("connect_error", (err) => console.log("socket connect_error:", err.message));
    s.on("error", (err) => console.log("socket error:", err));

    // public stream
    s.on("tours:created", (t) => push(`New tour: ${t.name}`, `/tour/${t.id}`));
    s.on("tours:updated", (t) => push(`Tour updated: ${t.name}`, `/tour/${t.id}`));
    s.on("tours:deleted", (t) => push(`Tour removed: ${t.name}`, null));

    // admin-only
    s.on("admin:cover-updated", (p) => push(`Cover image updated`, `/tour/${p.tour_id}`));
    s.on("album:added",   (p) => push(`Album updated • ${p.added ?? 1} image(s)`, `/tour/${p.tour_id}`));
    s.on("album:updated", (p) => push(`Album updated • ${p.action}`, `/tour/${p.tour_id}`));
    s.on("album:deleted", (p) => push(`Album image deleted`, `/tour/${p.tour_id}`));

    // bookings
    s.on("bookings:confirmed", (b) => push(`Booking confirmed • ${b.seats} seat(s)`, `/tour/${b.tour_id}`));
    s.on("admin:bookings:new", (b) => push(`New booking • ${b.seats} seat(s)`, `/tour/${b.tour_id}`));

    // cards
    s.on("pm:added",   (pm) => push(`Card saved • •••• ${pm.last4}`));
    s.on("pm:deleted", ()   => push(`Card removed`));
    s.on("pm:error",   (p)  => push(p?.message || "Failed to save card"));

    // custom toast events from pages
    const onToast = (e) => {
      const { msg, href } = e.detail || {};
      if (msg) push(msg, href);
    };
    window.addEventListener("app:toast", onToast);

    return () => {
      window.removeEventListener("app:toast", onToast);
      s.removeAllListeners();
      s.disconnect();
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col surface">
      <NavBar />
      <main className="flex-1">
        <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8 py-10">
          <Outlet />
        </div>
      </main>
      <Footer />

      {/* toast stack */}
      <div className="fixed top-20 right-4 z-[60] flex flex-col gap-2 items-end">
        {notifs.map((n) => (
          <Toast key={n.id} n={n} onClose={() => setNotifs((arr) => arr.filter((x) => x.id !== n.id))} />
        ))}
      </div>
    </div>
  );
}
