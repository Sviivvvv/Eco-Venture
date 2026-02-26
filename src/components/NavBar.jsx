import React from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import ThemeToggle from "./ThemeToggle.jsx";
import { AuthStore } from "../auth/AuthProvider.jsx";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";
import { Menu, X } from "lucide-react";

const API = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";

export default function NavBar() {
  const { user, logout } = React.useContext(AuthStore);
  const isAdmin = user?.role === "admin";
  const { pathname } = useLocation();
  const inAdmin = pathname.startsWith("/admin");

  // mobile drawer state
  const [open, setOpen] = React.useState(false);
  React.useEffect(() => setOpen(false), [pathname]);

  // close drawer on Esc
  React.useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // categories (cached to cut network work)
  const { data: cats = [] } = useQuery({
    queryKey: ["categories"],
    queryFn: async () => (await axios.get(`${API}/categories`)).data,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  // link item for mobile list
  const LinkItem = ({ to, children, onClick }) => (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        `block px-3 py-2 rounded hover:bg-[color:var(--panel)]/60 ${isActive ? "underline" : ""}`
      }
    >
      {children}
    </NavLink>
  );

  const drawerId = "mobile-menu";

  return (
    <header className="sticky top-0 z-50 brand-surface shadow">
      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8">
        <div className="h-14 flex items-center justify-between gap-3">
          {/* brand */}
          <Link to="/" className="font-semibold text-2xl tracking-tight">
            EcoVenture
          </Link>

          {/* primary nav (desktop) */}
          <nav className="hidden md:flex gap-6" aria-label="Primary">
            {isAdmin && inAdmin ? (
              <>
                <NavLink to="/admin/tours" className={({ isActive }) => `hover:underline ${isActive ? "underline" : ""}`}>
                  Manage Tours
                </NavLink>
                <NavLink to="/admin/users" className={({ isActive }) => `hover:underline ${isActive ? "underline" : ""}`}>
                  Manage Users
                </NavLink>
                <NavLink to="/admin/bookings" className={({ isActive }) => `hover:underline ${isActive ? "underline" : ""}`}>
                  Manage Bookings
                </NavLink>
                <NavLink to="/" className={({ isActive }) => `hover:underline ${isActive ? "underline" : ""}`}>
                  Exit Admin
                </NavLink>
              </>
            ) : (
              cats.map((c) => (
                <NavLink key={c.id} to={`/category/${c.id}`} className={({ isActive }) => `hover:underline ${isActive ? "underline" : ""}`}>
                  {c.name}
                </NavLink>
              ))
            )}
          </nav>

          {/* account + theme (desktop) */}
          <div className="hidden md:flex items-center gap-3">
            <ThemeToggle />
            {user ? (
              <>
                <span className="text-sm">Hi, {user.username}</span>
                {isAdmin && !inAdmin && (
                  <NavLink to="/admin/tours" className="px-3 py-1 rounded border border-white/30">
                    Admin
                  </NavLink>
                )}
                <NavLink to="/account" className="px-3 py-1 rounded border border-white/30">
                  My Tours
                </NavLink>
                <button
                  type="button"
                  className="px-3 py-1 rounded bg-ecoGreen hover:bg-ecoGreen-600 text-white"
                  onClick={logout}
                >
                  Logout
                </button>
              </>
            ) : (
              <NavLink to="/login" className="px-3 py-1 rounded bg-ecoGreen hover:bg-ecoGreen-600 text-white">
                Login
              </NavLink>
            )}
          </div>

          {/* theme + burger (mobile) */}
          <div className="md:hidden flex items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              className="p-2 rounded border border-white/30"
              onClick={() => setOpen(true)}
              aria-label="Open menu"
              aria-haspopup="dialog"
              aria-controls={drawerId}
              aria-expanded={open}
            >
              <Menu className="w-5 h-5" />
            </button>
          </div>
        </div>
      </div>

      {/* mobile drawer */}
      {open && (
        <div className="md:hidden fixed inset-0 z-[60]">
          <div className="absolute inset-0 bg-black/40" onClick={() => setOpen(false)} />
          <div
            id={drawerId}
            role="dialog"
            aria-modal="true"
            className="absolute right-0 top-0 h-full w-80 max-w-[85vw] elevated shadow-xl p-4 flex flex-col"
          >
            <div className="flex items-center justify-between mb-3">
              <div className="font-semibold text-xl">Menu</div>
              <button type="button" className="p-2 rounded border" onClick={() => setOpen(false)} aria-label="Close menu">
                <X className="w-4 h-4" />
              </button>
            </div>

            {user ? (
              <div className="mb-3 text-sm">
                <div className="font-medium">Signed in</div>
                <div className="opacity-80">@{user.username}</div>
              </div>
            ) : (
              <div className="mb-3 text-sm opacity-80">You’re browsing as guest</div>
            )}

            {isAdmin && inAdmin ? (
              <>
                <div className="text-xs uppercase tracking-wide text-muted mb-1">Admin</div>
                <LinkItem to="/admin/tours" onClick={() => setOpen(false)}>Manage Tours</LinkItem>
                <LinkItem to="/admin/users" onClick={() => setOpen(false)}>Manage Users</LinkItem>
                <LinkItem to="/admin/bookings" onClick={() => setOpen(false)}>Manage Bookings</LinkItem>
                <LinkItem to="/" onClick={() => setOpen(false)}>Exit Admin</LinkItem>
              </>
            ) : (
              <>
                <div className="text-xs uppercase tracking-wide text-muted mb-1">Categories</div>
                {cats.map((c) => (
                  <LinkItem key={c.id} to={`/category/${c.id}`} onClick={() => setOpen(false)}>
                    {c.name}
                  </LinkItem>
                ))}
              </>
            )}

            <div className="mt-4 border-t border-token pt-3">
              {user ? (
                <div className="flex flex-col gap-2">
                  {isAdmin && !inAdmin && (
                    <LinkItem to="/admin/tours" onClick={() => setOpen(false)}>Admin</LinkItem>
                  )}
                  <LinkItem to="/account" onClick={() => setOpen(false)}>My Tours</LinkItem>
                  <button
                    type="button"
                    className="mt-1 px-3 py-2 rounded bg-ecoGreen hover:bg-ecoGreen-600 text-white text-sm"
                    onClick={() => { setOpen(false); logout(); }}
                  >
                    Logout
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="block px-3 py-2 rounded bg-ecoGreen hover:bg-ecoGreen-600 text-white text-center text-sm"
                >
                  Login
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
