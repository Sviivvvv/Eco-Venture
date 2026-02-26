import { Outlet } from "react-router-dom";

export default function AdminLayout() {
  return (
    <main id="main-content" className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8 py-6">
      <Outlet />
    </main>
  );
}