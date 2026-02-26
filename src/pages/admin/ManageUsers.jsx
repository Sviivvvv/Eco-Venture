import React, { useState, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import UsersTable from "../../components/admin/users/UsersTable.jsx";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const authHeaders = () => {
  const t = localStorage.getItem("token");
  return t ? { Authorization: `Bearer ${t}` } : {};
};

export default function ManageUsers() {
  const [savingId, setSavingId] = useState(null);

  // fetch users list
  const {
    data: users = [],
    refetch,
    isLoading,
  } = useQuery({
    queryKey: ["admin-users"],
    queryFn: async () => (await axios.get(`${API}/admin/users`, { headers: authHeaders() })).data,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
    keepPreviousData: true,
  });

  // update role
  const changeRole = useCallback(async (id, role) => {
    setSavingId(id);
    try {
      const res = await axios.put(
        `${API}/admin/users/${id}/role`,
        { role },
        { headers: { "Content-Type": "application/json", ...authHeaders() } }
      );
      if (res.data?.error) alert(res.data.error);
      await refetch();
    } catch (e) {
      alert("Failed to update role");
    } finally {
      setSavingId(null);
    }
  }, [refetch]);

  // delete user
  const remove = useCallback(async (id) => {
    if (!confirm("Delete this user?")) return;
    try {
      await axios.delete(`${API}/admin/users/${id}`, { headers: authHeaders() });
      await refetch();
    } catch {
      alert("Failed to delete user");
    }
  }, [refetch]);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-xl font-semibold">Manage Users</h1>
        <div />
      </div>

      <UsersTable
        users={users}
        loading={isLoading}
        savingId={savingId}
        onChangeRole={changeRole}
        onDelete={remove}
      />
    </div>
  );
}
