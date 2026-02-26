import React, { useContext } from "react";
import { Navigate } from "react-router-dom";
import { AuthStore } from "../auth/AuthProvider.jsx";

export default function AdminRoute({ children }) {
  const { user, loading } = useContext(AuthStore);
  if (loading) return null; // or a spinner
  if (!user || user.role !== "admin") return <Navigate to="/" replace />;
  return children;
}
