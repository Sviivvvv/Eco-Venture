import { Link } from "react-router-dom";

// builds a public URL for images (supports /storage/*)
const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const FILE_BASE = (API || "").replace(/\/api\/?$/, "");
const toPublicUrl = (p) =>
  !p ? "" : /^https?:\/\//i.test(p) ? p : p.startsWith("/") ? `${FILE_BASE}${p}` : `${FILE_BASE}/${p}`;

export default function TourCard({ t }) {
  return (
    <Link
      to={`/tour/${t.id}`}
      className="rounded-xl overflow-hidden shadow hover:shadow-md bg-ecoBrown text-white transition-shadow"
      aria-label={`View ${t.name}`}
    >
  
      <img
        src={toPublicUrl(t.imageUrl)}
        alt={`${t.name} cover`}
        className="w-full aspect-video object-cover opacity-95"
        width="1600"
        height="900"
        loading="lazy"
        decoding="async"
      />
      <div className="p-3">
        <div className="font-semibold">{t.name}</div>
        <div className="text-sm opacity-90">
          {t.category} • £{Number(t.price).toFixed(2)} • {t.availableSlots} slots
        </div>
      </div>
    </Link>
  );
}