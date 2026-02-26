import React, { useEffect, useState, useId } from "react";
import axios from "axios";
import AlbumModal from "./AlbumModal.jsx";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const authHeaders = () => {
  const t = localStorage.getItem("token");
  return t ? { Authorization: `Bearer ${t}` } : {};
};

const FILE_BASE = (API || "").replace(/\/api\/?$/, "");
const toPublicUrl = (p) =>
  !p ? "" : /^https?:\/\//i.test(p) ? p : p.startsWith("/") ? `${FILE_BASE}${p}` : `${FILE_BASE}/${p}`;

export default function TourFormModal({ open, onClose, onSaved, categories, initial }) {
  const isEdit = !!initial;
  const [form, setForm] = useState({
    category_id: "",
    category_name: "",
    name: "",
    location: "",
    description: "",
    price: "",
    available_slots: "",
    start_date: "",
    end_date: "",
  });
  const [cover, setCover] = useState(null);

  const [albumModalOpen, setAlbumModalOpen] = useState(false);
  const [draftAlbumFiles, setDraftAlbumFiles] = useState([]);

  // ids for labels
  const titleId = useId();
  const catId = useId();
  const nameId = useId();
  const locId = useId();
  const descId = useId();
  const priceId = useId();
  const slotsId = useId();
  const startId = useId();
  const endId = useId();
  const coverId = useId();

  // fill form when opening
  useEffect(() => {
    if (!open) return;
    if (!isEdit) {
      setForm({
        category_id: "",
        category_name: "",
        name: "",
        location: "",
        description: "",
        price: "",
        available_slots: "",
        start_date: "",
        end_date: "",
      });
      setCover(null);
      setDraftAlbumFiles([]);
      return;
    }
    setForm({
      category_id: initial.category_id ?? "",
      category_name: categories.find((c) => c.id === initial.category_id)?.name ?? "",
      name: initial.name ?? "",
      location: initial.location ?? "",
      description: initial.description ?? "",
      price: initial.price ?? "",
      available_slots: initial.available_slots ?? "",
      start_date: initial.start_date ?? "",
      end_date: initial.end_date ?? "",
    });
    setCover(null);
  }, [open, isEdit, initial, categories]);

  if (!open) return null;

  // submit handler
  async function onSubmit(e) {
    e.preventDefault();
    const fd = new FormData();
    if (form.category_name) fd.append("category_name", form.category_name);
    if (form.category_id) fd.append("category_id", form.category_id);
    fd.append("name", form.name);
    fd.append("location", form.location);
    fd.append("description", form.description);
    fd.append("price", form.price);
    fd.append("available_slots", form.available_slots);
    fd.append("start_date", form.start_date);
    fd.append("end_date", form.end_date);
    if (cover) fd.append("cover", cover);
    if (!isEdit && draftAlbumFiles.length) draftAlbumFiles.forEach((f) => fd.append("album", f));

    const url = isEdit ? `${API}/admin/tours/${initial.id}` : `${API}/admin/tours`;
    const method = isEdit ? "put" : "post";

    const res = await axios[method](url, fd, { headers: authHeaders() });
    if (res.data?.error) {
      alert(res.data.error);
      return;
    }
    await onSaved();
  }

  // close on backdrop click
  const onBackdrop = (e) => e.target === e.currentTarget && onClose();

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6"
      onClick={onBackdrop}
      style={{ background: "rgba(94,58,31,0.45)" }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      {/* container */}
      <div className="elevated w-full max-w-[92vw] sm:max-w-2xl rounded-2xl shadow-2xl border border-token flex flex-col">
        {/* header */}
        <div className="px-4 sm:px-6 py-3 brand-surface sticky top-0 z-10 flex items-center justify-between rounded-t-2xl">
          <h3 id={titleId} className="text-base sm:text-lg font-semibold m-0">
            {isEdit ? `Edit Tour #${initial.id}` : "Create Tour"}
          </h3>
          <button type="button" className="rounded px-2 py-1 bg-white/10 hover:bg-white/20" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="p-4 sm:p-6 overflow-y-auto" style={{ maxHeight: "70vh" }}>
          {/* Details */}
          <div className="mb-6">
            <div className="text-sm font-semibold mb-2">Details</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label htmlFor={catId}>
                <div className="text-sm">Category</div>
                <select
                  id={catId}
                  className="w-full border rounded p-2"
                  value={form.category_name}
                  onChange={(e) => setForm((f) => ({ ...f, category_name: e.target.value }))}
                  aria-label="Category"
                >
                  <option value="">Select category</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label htmlFor={nameId}>
                <div className="text-sm">Tour Name</div>
                <input
                  id={nameId}
                  className="w-full border rounded p-2"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  autoComplete="off"
                />
              </label>

              <label className="md:col-span-2" htmlFor={locId}>
                <div className="text-sm">Location (text only)</div>
                <input
                  id={locId}
                  className="w-full border rounded p-2"
                  value={form.location}
                  onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                  autoComplete="off"
                />
              </label>

              <label className="md:col-span-2" htmlFor={descId}>
                <div className="text-sm">Description</div>
                <textarea
                  id={descId}
                  rows={3}
                  className="w-full border rounded p-2"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </label>
            </div>
          </div>

          {/* Pricing & Schedule */}
          <div className="mb-6">
            <div className="text-sm font-semibold mb-2">Pricing & Schedule</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label htmlFor={priceId}>
                <div className="text-sm">Price</div>
                <input
                  id={priceId}
                  type="number"
                  step="0.01"
                  className="w-full border rounded p-2"
                  value={form.price}
                  onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                  inputMode="decimal"
                  autoComplete="off"
                />
              </label>
              <label htmlFor={slotsId}>
                <div className="text-sm">Available Slots</div>
                <input
                  id={slotsId}
                  type="number"
                  className="w-full border rounded p-2"
                  value={form.available_slots}
                  onChange={(e) => setForm((f) => ({ ...f, available_slots: e.target.value }))}
                  inputMode="numeric"
                  autoComplete="off"
                />
              </label>
              <label htmlFor={startId}>
                <div className="text-sm">Start Date</div>
                <input
                  id={startId}
                  type="date"
                  className="w-full border rounded p-2"
                  value={form.start_date ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))}
                  autoComplete="off"
                />
              </label>
              <label htmlFor={endId}>
                <div className="text-sm">End Date</div>
                <input
                  id={endId}
                  type="date"
                  className="w-full border rounded p-2"
                  value={form.end_date ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))}
                  autoComplete="off"
                />
              </label>
            </div>
          </div>

          {/* Images */}
          <div className="mb-4">
            <div className="text-sm font-semibold mb-2">Images</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 border rounded-lg p-4">
              <label className="min-w-0" htmlFor={coverId}>
                <div className="text-sm">Cover Image (replaces current)</div>
                <input
                  id={coverId}
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCover(e.target.files?.[0] || null)}
                  className="block w-full sm:max-w-xs text-sm truncate
                             file:mr-3 file:px-3 file:py-2 file:rounded file:border-0
                             file:bg-[var(--brand)] file:text-white hover:file:opacity-90"
                  aria-label="Cover image"
                />
                {isEdit && initial.image_url && (
                  <div className="mt-2">
                    <img
                      src={toPublicUrl(initial.image_url)}
                      alt="Current cover"
                      className="h-20 rounded"
                      width="160"
                      height="80"
                      loading="lazy"
                      decoding="async"
                    />
                  </div>
                )}
              </label>

              <div className="flex items-end justify-between gap-3">
                <div className="text-sm text-muted">
                  {isEdit
                    ? "Manage album images for this tour."
                    : `${draftAlbumFiles.length} album image(s) staged for upload.`}
                </div>
                <button
                  type="button"
                  className="px-3 py-2 rounded brand-surface hover:opacity-90 whitespace-nowrap"
                  onClick={() => setAlbumModalOpen(true)}
                  aria-haspopup="dialog"
                  aria-controls="album-modal"
                >
                  Manage Album
                </button>
              </div>
            </div>
          </div>
        </form>

        {/* footer */}
        <div className="px-4 sm:px-6 py-3 brand-surface sticky bottom-0 rounded-b-2xl">
          <div className="flex justify-end gap-2">
            <button type="button" className="px-3 py-2 rounded bg-white/15 hover:bg-white/25" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="px-3 py-2 rounded bg-white text-[var(--brand)]" onClick={onSubmit}>
              {isEdit ? "Save" : "Create"}
            </button>
          </div>
        </div>

        <div id="album-modal">
          <AlbumModal
            open={albumModalOpen}
            onClose={() => setAlbumModalOpen(false)}
            tourId={isEdit ? initial.id : null}
            draftFiles={draftAlbumFiles}
            setDraftFiles={setDraftAlbumFiles}
          />
        </div>
      </div>
    </div>
  );
}
