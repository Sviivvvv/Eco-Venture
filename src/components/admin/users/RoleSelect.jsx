import React from "react";

// tiny role dropdown used in UsersTable
export default function RoleSelect({ value, onChange, disabled }) {
  return (
    <select
      value={value}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      aria-label="User role"
      className="border rounded p-1 bg-[var(--panel)] text-[var(--text)]"
    >
      <option value="customer">Customer</option>
      <option value="admin">Admin</option>
    </select>
  );
}
