import { useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import TourCard from "../components/TourCard.jsx";
import SearchBar from "../components/SearchBar.jsx";

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

export default function Category() {
  const { id } = useParams();
  const [sp, setSp] = useSearchParams();
  const q = sp.get('q') ?? '';

  // fetch category info
  const catQ = useQuery({
    queryKey: ['category', id],
    queryFn: async () => (await axios.get(`${API}/categories/${id}`)).data
  });

  // fetch tours for this category (with search term)
  const toursQ = useQuery({
    enabled: !!id,
    queryKey: ['tours', id, q],
    queryFn: async () => (await axios.get(`${API}/tours`, { params: { categoryId: id, q } })).data
  });

  const catName = catQ.data?.name ?? 'Category';

  return (
    <div className="space-y-3">
      <h2 className="text-2xl font-semibold text-ecoBrown">{catName}</h2>
      {/* updates ?q= in the URL */}
      <SearchBar value={q} onChange={(v)=>setSp(v ? { q: v } : {})} />

      {(catQ.isPending || toursQ.isPending) && <p>Loading…</p>}
      {toursQ.error && <p className="text-red-600">Failed to load tours.</p>}

      {/* cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(toursQ.data || []).map(t => <TourCard key={t.id} t={t} />)}
      </div>

      {/* empty */}
      {(!toursQ.isPending && (toursQ.data || []).length === 0) && <p>No tours found.</p>}
    </div>
  );
}
