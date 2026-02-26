import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Link } from "react-router-dom";
import CategoryCard from "../components/CategoryCard.jsx";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const HERO_URL = "/storage/Banners/HomePageBanner.png";

export default function Home() {
  // categories
  const { data: cats = [], isPending: catsLoading } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await axios.get(`${API}/categories`)).data,
  });

  // tours shown on home
  const { data: tours = [], isPending: toursLoading } = useQuery({
    queryKey: ["toursHome"],
    queryFn: async () => (await axios.get(`${API}/tours`)).data,
  });

  // next three tours by start date
  const latestTours = [...tours]
    .filter((t) => t?.startDate)
    .sort((a, b) => new Date(a.startDate) - new Date(b.startDate))
    .slice(0, 3);

  return (
    <div className="space-y-10 md:space-y-14">
      {/* hero banner */}
      <section aria-label="EcoVenture intro" className="relative -mx-4 sm:-mx-6 md:-mx-8 lg:-mx-10">
        <div className="relative h-[46vh] md:h-[56vh] min-h-[360px] md:min-h-[480px] max-h-[640px] overflow-hidden rounded-none sm:rounded-3xl ring-1 ring-black/10">
          <img
            src={HERO_URL}
            alt="EcoVenture landscape banner"
            className="absolute inset-0 h-full w-full object-cover object-[50%_0%] md:object-[50%_12%]"
            loading="eager"               // LCP image
            fetchpriority="high"          // hint to prioritize
            decoding="async"              // let browser decode off main thread
            sizes="100vw"                 // responsive size hint
          />
          <div className="absolute inset-0 bg-gradient-to-tr from-black/70 via-black/20 to-transparent" />
          <div className="relative h-full flex items-end sm:items-center">
            <div className="container mx-auto px-4 sm:px-6 md:px-8 pb-6 sm:pb-0">
              <div className="max-w-2xl text-white">
                <h1 className="text-3xl md:text-5xl font-extrabold leading-tight drop-shadow">
                  Discover eco-friendly adventures across the UK
                </h1>
                <p className="mt-2 text-sm md:text-base font-bold text-white/90">
                  Hiking, cycling, nature walks and coastal routes, ready to explore and book online.
                </p>
                <div className="mt-5">
                  <a
                    href="#categories"
                    className="px-5 py-2 rounded-xl bg-white text-gray-900 font-medium hover:bg-white/90 transition"
                    aria-label="Skip to categories"
                  >
                    Browse categories
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container mx-auto px-4 sm:px-6 md:px-8">
        {/* features */}
        <section aria-label="Key features">
          <div className="grid md:grid-cols-3 gap-4 md:gap-6">
            <FeatureCard title="Expert guides" text="Trails, wildlife and hidden gems with locals." emoji="🧭" />
            <FeatureCard title="Small groups" text="Safer, friendlier and more relaxed trips." emoji="👥" />
            <FeatureCard title="Flexible booking" text="Instant confirmation & easy changes." emoji="🗓️" />
          </div>
        </section>

        {/* latest tours */}
        <section aria-label="Latest tours" className="space-y-4 mt-8 md:mt-10">
          <div className="flex items-end justify-between">
            <h2 className="text-xl md:text-2xl font-semibold">Latest tours</h2>
            {!toursLoading && (
              <div className="text-sm text-muted">
                {tours.length} tour{tours.length === 1 ? "" : "s"} available
              </div>
            )}
          </div>

          {toursLoading ? (
            <div className="grid md:grid-cols-3 gap-6">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : latestTours.length === 0 ? (
            <EmptyState
              title="No upcoming tours yet"
              text="Check back soon or explore all categories below."
              cta={<Link to="/tours" className="text-primary underline">Browse all tours</Link>}
            />
          ) : (
            <div className="grid md:grid-cols-3 gap-6">
              {latestTours.map((t) => (
                <Link
                  key={t.id}
                  to={`/tour/${t.id}`}
                  className="group rounded-2xl overflow-hidden border border-token panel hover:shadow-md transition-shadow"
                >
                  <div className="aspect-[16/9] overflow-hidden bg-muted/10">
                    <img
                      src={t.imageUrl || "/placeholder_tour.jpg"}
                      alt={t.name}
                      className="h-full w-full object-cover group-hover:scale-[1.02] transition-transform"
                      loading="lazy"                 // defer below-the-fold
                      decoding="async"               // faster decode
                      sizes="(min-width: 768px) 33vw, 100vw" // responsive hint
                    />
                  </div>
                  <div className="p-4">
                    <div className="font-semibold leading-snug">{t.name}</div>
                    <div className="mt-1 text-sm text-muted">
                      {t.category} • £{Number(t.price ?? 0).toFixed(2)}
                    </div>
                    <div className="mt-1 text-xs text-muted">
                      Starts {formatDate(t.startDate)}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* categories */}
        <section id="categories" aria-label="Explore by category" className="pt-2 md:pt-4">
          <div className="mt-8 md:mt-10">
            <h2 className="text-xl md:text-2xl font-semibold">Explore by category</h2>
            <p className="text-sm text-muted mt-1">Pick a theme to see itineraries and availability.</p>
          </div>

          {catsLoading ? (
            <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6 mt-4">
              <CategorySkeleton />
              <CategorySkeleton />
              <CategorySkeleton />
              <CategorySkeleton />
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 md:grid-cols-4 gap-6 mt-4">
              {cats.map((c) => (
                <CategoryCard
                  key={c.id}
                  id={c.id}
                  title={c.name}
                  subtitle={`Explore ${c.name.toLowerCase()}`}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* small cards and helpers */

function FeatureCard({ title, text, emoji }) {
  return (
    <div className="rounded-2xl border border-token panel p-5 flex items-start gap-3">
      <div className="text-2xl leading-none select-none" aria-hidden="true">{emoji}</div>
      <div>
        <div className="font-semibold">{title}</div>
        <p className="text-sm text-muted mt-1">{text}</p>
      </div>
    </div>
  );
}

function SkeletonCard() {
  return (
    <div className="rounded-2xl overflow-hidden border border-token panel" aria-hidden="true">
      <div className="aspect-[16/9] animate-pulse bg-muted/20" />
      <div className="p-4 space-y-2">
        <div className="h-4 w-2/3 bg-muted/20 rounded" />
        <div className="h-3 w-1/2 bg-muted/20 rounded" />
        <div className="h-3 w-1/3 bg-muted/20 rounded" />
      </div>
    </div>
  );
}

function CategorySkeleton() {
  return (
    <div className="rounded-2xl border border-token panel p-4" aria-hidden="true">
      <div className="h-24 rounded-xl bg-muted/20 animate-pulse" />
      <div className="h-4 w-2/3 bg-muted/20 rounded mt-3" />
      <div className="h-3 w-1/2 bg-muted/20 rounded mt-2" />
    </div>
  );
}

function EmptyState({ title, text, cta }) {
  return (
    <div className="rounded-2xl border border-dashed border-token panel p-8 text-center">
      <h3 className="font-semibold">{title}</h3>
      <p className="text-sm text-muted mt-1">{text}</p>
      <div className="mt-3">{cta}</div>
    </div>
  );
}

function formatDate(d) {
  if (!d) return "TBA";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "TBA";
  return dt.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "2-digit" });
}
