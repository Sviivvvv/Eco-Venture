import React, { useMemo, useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import TourTable from "../../components/admin/tours/TourTable.jsx";
import TourFormModal from "../../components/admin/tours/TourFormModal.jsx";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const authHeaders = () => {
  const t = localStorage.getItem("token");
  return t ? { Authorization: `Bearer ${t}` } : {};
};

export default function ManageTours() {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTour, setEditingTour] = useState(null);

  // cache categories a bit longer
  const { data: categories = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await axios.get(`${API}/categories`)).data,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // list of tours for admin
  const {
    data: tours = [],
    refetch,
    isLoading,
  } = useQuery({
    queryKey: ["admin-tours"],
    queryFn: async () => (await axios.get(`${API}/admin/tours`, { headers: authHeaders() })).data,
    staleTime: 60 * 1000,
    keepPreviousData: true,
    refetchOnWindowFocus: false,
  });

  // quick id->name map for table
  const catNameById = useMemo(() => {
    const m = new Map();
    categories.forEach((c) => m.set(c.id, c.name));
    return m;
  }, [categories]);

  // open modal for new tour
  const onNew = useCallback(() => {
    setEditingTour(null);
    setModalOpen(true);
  }, []);

  // open modal with existing tour
  const onEdit = useCallback(async (id) => {
    const { data } = await axios.get(`${API}/admin/tours/${id}`, { headers: authHeaders() });
    setEditingTour(data);
    setModalOpen(true);
  }, []);

  // delete a tour and refresh
  const onDelete = useCallback(async (id) => {
    if (!confirm("Delete this tour?")) return;
    await axios.delete(`${API}/admin/tours/${id}`, { headers: authHeaders() });
    await refetch();
  }, [refetch]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">Manage Tours</h1>
        <button
          type="button"
          className="px-3 py-2 rounded brand-surface hover:opacity-90"
          onClick={onNew}
          aria-label="Create new tour"
        >
          + New Tour
        </button>
      </div>

      <TourTable
        tours={tours}
        loading={isLoading}
        catNameById={catNameById}
        onEdit={onEdit}
        onDelete={onDelete}
      />

      <TourFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={async () => {
          setModalOpen(false);
          setEditingTour(null);
          await refetch();
        }}
        categories={categories}
        initial={editingTour}
      />
    </div>
  );
}
