import React, { useEffect, useState } from "react";
import axios from "axios";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const authHeaders = () => {
  const t = localStorage.getItem("token");
  return t ? { Authorization: `Bearer ${t}` } : {};
};

const FILE_BASE = (API || "").replace(/\/api\/?$/, "");
const toPublicUrl = (p) =>
  !p ? "" : /^https?:\/\//i.test(p) ? p : p.startsWith("/") ? `${FILE_BASE}${p}` : `${FILE_BASE}/${p}`;

export default function AlbumModal({ open, onClose, tourId, draftFiles, setDraftFiles }) {
  const isDraft = !tourId;
  const [album, setAlbum] = useState([]);
  const [loading, setLoading] = useState(false);

  // loads existing album when opening modal on an existing tour
  useEffect(() => {
    if (!open || isDraft) return;
    (async () => {
      setLoading(true);
      try {
        const { data } = await axios.get(`${API}/admin/tours/${tourId}`, { headers: authHeaders() });
        setAlbum(data.album || []);
      } finally {
        setLoading(false);
      }
    })();
  }, [open, isDraft, tourId]);

  if (!open) return null;

  // closes when clicking the backdrop
  const onBackdrop = (e) => e.target === e.currentTarget && onClose();

  async function patchItem(row) {
    const fd = new FormData();
    if (row._file) fd.append("image", row._file);
    fd.append("alt", row.alt ?? "");
    fd.append("sort_order", row.sort_order ?? 0);
    const { data } = await axios.patch(`${API}/admin/tours/${tourId}/album/${row.id}`, fd, {
      headers: authHeaders(),
    });
    setAlbum((list) => list.map((x) => (x.id === row.id ? { ...x, ...data, _file: undefined } : x)));
  }

  async function deleteItem(id) {
    await axios.delete(`${API}/admin/tours/${tourId}/album/${id}`, { headers: authHeaders() });
    setAlbum((list) => list.filter((x) => x.id !== id));
  }

  async function applyOrderExisting() {
    const order = album.slice().sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0)).map((x) => x.id);
    await axios.put(
      `${API}/admin/tours/${tourId}/album/sort`,
      { order },
      { headers: { "Content-Type": "application/json", ...authHeaders() } }
    );
  }

  async function appendNewToExisting(files) {
    if (!files?.length) return;
    const fd = new FormData();
    [...files].forEach((f) => fd.append("album", f));
    await axios.put(`${API}/admin/tours/${tourId}`, fd, { headers: authHeaders() });
    const { data } = await axios.get(`${API}/admin/tours/${tourId}`, { headers: authHeaders() });
    setAlbum(data.album || []);
  }

  const removeDraft = (i) => setDraftFiles((a) => a.filter((_, idx) => idx !== i));
  const moveDraft = (i, d) =>
    setDraftFiles((arr) => {
      const a = [...arr];
      const j = i + d;
      if (j < 0 || j >= a.length) return a;
      [a[i], a[j]] = [a[j], a[i]];
      return a;
    });

  const titleId = "album-modal-title";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
      onClick={onBackdrop}
      style={{ background: "rgba(94,58,31,0.45)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      {/* container */}
      <div className="elevated w-full max-w-[92vw] sm:max-w-2xl lg:max-w-4xl rounded-2xl shadow-2xl border border-token flex flex-col">
        {/* header */}
        <div className="px-4 sm:px-6 py-3 brand-surface sticky top-0 z-10 flex items-center justify-between rounded-t-2xl">
          <h3 id={titleId} className="text-base sm:text-lg font-semibold m-0">
            {isDraft ? "Album (new tour)" : `Album (Tour #${tourId})`}
          </h3>
          <button type="button" className="rounded px-2 py-1 bg-white/10 hover:bg-white/20" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto" style={{ maxHeight: "70vh" }}>
          {/* add images */}
          <div className="border rounded-lg p-3 sm:p-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="font-medium">Add images</div>
                <div className="text-xs text-muted">
                  {isDraft ? "These upload when creating the tour." : "These upload immediately."}
                </div>
              </div>

              <input
                type="file"
                accept="image/*"
                aria-label="Add images"
                multiple
                onChange={(e) =>
                  isDraft ? setDraftFiles((f) => [...f, ...e.target.files]) : appendNewToExisting(e.target.files)
                }
                className="block w-full sm:w-auto max-w-full text-sm truncate
                           file:mr-3 file:px-3 file:py-2 file:rounded file:border-0
                           file:bg-[var(--brand)] file:text-white hover:file:opacity-90"
              />
            </div>
          </div>

          {/* lists */}
          {isDraft ? (
            !draftFiles.length ? (
              <div className="text-sm text-muted">No images yet.</div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {draftFiles.map((f, idx) => (
                  <div key={idx} className="flex items-start gap-3 border rounded p-2">
                    {/* preview: explicit size + lazy to help CLS/Lighthouse */}
                    <img
                      src={URL.createObjectURL(f)}
                      alt={f.name || "Selected image"}
                      className="h-16 w-24 object-cover rounded shrink-0"
                      width="96"
                      height="64"
                      loading="lazy"
                      decoding="async"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{f.name}</div>
                      <div className="text-xs text-muted">{(f.size / 1024).toFixed(1)} KB</div>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" className="px-2 py-1 border rounded" onClick={() => moveDraft(idx, -1)}>
                        ↑
                      </button>
                      <button type="button" className="px-2 py-1 border rounded" onClick={() => moveDraft(idx, +1)}>
                        ↓
                      </button>
                      <button
                        type="button"
                        className="px-2 py-1 border rounded text-red-600"
                        onClick={() => removeDraft(idx)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : loading ? (
            <div className="text-sm text-muted" role="status" aria-busy="true">
              Loading…
            </div>
          ) : !album.length ? (
            <div className="text-sm text-muted">No images yet.</div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3">
                {album.map((img, idx) => (
                  <div key={img.id} className="flex items-start gap-3 border rounded p-2">
                    {/* server image: explicit size + lazy to help CLS/Lighthouse */}
                    <img
                      src={toPublicUrl(img.url)}
                      alt={img.alt || "Album image"}
                      className="h-16 w-24 object-cover rounded shrink-0"
                      width="96"
                      height="64"
                      loading="lazy"
                      decoding="async"
                    />

                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="col-span-1 sm:col-span-2">
                        <div className="text-xs">Alt text</div>
                        <input
                          className="w-full border rounded p-2"
                          value={img.alt || ""}
                          onChange={(e) =>
                            setAlbum((l) => l.map((x) => (x.id === img.id ? { ...x, alt: e.target.value } : x)))
                          }
                          aria-label="Alt text"
                        />
                      </label>

                      <label>
                        <div className="text-xs">Sort order</div>
                        <input
                          type="number"
                          className="w-full border rounded p-2"
                          value={img.sort_order ?? 0}
                          onChange={(e) =>
                            setAlbum((l) =>
                              l.map((x) => (x.id === img.id ? { ...x, sort_order: Number(e.target.value) } : x))
                            )
                          }
                          aria-label="Sort order"
                          inputMode="numeric"
                        />
                      </label>

                      <label className="min-w-0">
                        <div className="text-xs">Replace image</div>
                        <input
                          type="file"
                          accept="image/*"
                          aria-label="Replace image"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) setAlbum((l) => l.map((x) => (x.id === img.id ? { ...x, _file: f } : x)));
                          }}
                          className="block w-full sm:max-w-[220px] text-sm truncate
                                     file:mr-3 file:px-3 file:py-2 file:rounded file:border-0
                                     file:bg-[var(--brand)] file:text-white hover:file:opacity-90"
                        />
                      </label>
                    </div>

                    <div className="flex flex-col gap-2">
                      <button type="button" className="px-2 py-1 border rounded" onClick={() => patchItem(album[idx])}>
                        Save
                      </button>
                      <button
                        type="button"
                        className="px-2 py-1 border rounded text-red-600"
                        onClick={() => deleteItem(img.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="text-right">
                <button
                  type="button"
                  className="px-3 py-2 rounded brand-surface hover:opacity-90"
                  onClick={applyOrderExisting}
                >
                  Apply Order
                </button>
              </div>
            </>
          )}
        </div>

        {/* footer */}
        <div className="px-4 sm:px-6 py-3 brand-surface sticky bottom-0 rounded-b-2xl">
          <div className="flex justify-end">
            <button type="button" className="px-3 py-2 rounded bg-white/15 hover:bg-white/25" onClick={onClose}>
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
