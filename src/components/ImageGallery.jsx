import React from "react";

export default function ImageGallery({ images = [], cover, title = "Gallery" }) {
  const all = (cover ? [cover, ...images] : images).filter(Boolean);
  const [open, setOpen] = React.useState(false);
  const [idx, setIdx] = React.useState(0);

  // opens modal at a specific index
  const openAt = (i) => { setIdx(i); setOpen(true); };
  const close = () => setOpen(false);
  const next = () => setIdx((i) => (i + 1) % all.length);
  const prev = () => setIdx((i) => (i - 1 + all.length) % all.length);

  // keyboard controls when modal is open
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") prev();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!all.length) return null;

  const modalTitleId = "gallery-modal-title";

  return (
    <div className="space-y-2">
      {/* cover */}
      <div className="relative group">
        <img
          src={all[0]}
          alt={`${title} image 1`}
          className="w-full aspect-video object-cover rounded-xl shadow"
          decoding="async"
          fetchpriority="high" // helps LCP for the first image
        />
        <button
          type="button"
          onClick={() => openAt(0)}
          aria-label="Open album"
          className="absolute inset-0 rounded-xl focus:outline-none focus:ring-2 focus:ring-white/70"
        />
        <div className="absolute left-3 bottom-3">
          <span className="px-2 py-1 text-xs rounded bg-ecoBrown text-white opacity-90 group-hover:opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
            Album • {all.length} {all.length === 1 ? "image" : "images"}
          </span>
        </div>
      </div>

      {/* thumbs */}
      {all.length > 1 && (
        <div className="grid grid-cols-3 md:grid-cols-4 gap-2">
          {all.slice(1, 5).map((src, i) => (
            <button key={i} type="button" onClick={() => openAt(i + 1)} className="group relative">
              <img
                src={src}
                alt={`${title} thumbnail ${i + 2}`}
                className="w-full aspect-video object-cover rounded-lg"
                loading="lazy" // thumbs can be lazy
                decoding="async"
              />
              <span className="absolute inset-0 rounded-lg bg-black/0 group-hover:bg-black/15 transition" />
            </button>
          ))}
          {all.length > 5 && (
            <button type="button" onClick={() => openAt(5)} className="rounded-lg bg-ecoBrown text-white text-sm px-3 py-2">
              +{all.length - 5} more
            </button>
          )}
        </div>
      )}

      {/* modal */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={modalTitleId}
        >
          <div className="relative max-w-5xl w-full">
            <h2 id={modalTitleId} className="sr-only">{title}</h2>
            <img
              src={all[idx]}
              alt={`${title} image ${idx + 1}`}
              className="w-full max-h-[80vh] object-contain rounded-xl shadow-2xl"
              decoding="async"
            />
            <button
              type="button"
              onClick={close}
              className="absolute -top-3 -right-3 bg-ecoBrown text-white rounded-full w-9 h-9"
              aria-label="Close"
            >
              ✕
            </button>
            {all.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={prev}
                  className="absolute left-0 top-1/2 -translate-y-1/2 bg-ecoBrown text-white rounded-full w-10 h-10"
                  aria-label="Previous"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={next}
                  className="absolute right-0 top-1/2 -translate-y-1/2 bg-ecoBrown text-white rounded-full w-10 h-10"
                  aria-label="Next"
                >
                  ›
                </button>
              </>
            )}
            <div className="mt-3 text-center text-white opacity-90 text-sm" aria-live="polite">
              {title} — {idx + 1}/{all.length}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
