import React from "react";
import { Link } from "react-router-dom";

export default function Footer() {
  // site footer with brand, quick links, and contact
  return (
    <footer className="mt-16 brand-surface">
      <div className="mx-auto max-w-screen-2xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 md:gap-12 items-start">
          {/* brand */}
          <div className="md:text-left">
            <div className="text-xl font-semibold">EcoVenture</div>
            <p className="opacity-80 text-sm mt-2">Eco-friendly tours & adventures across the UK.</p>
          </div>

          {/* links */}
          <nav className="md:text-center" aria-label="Footer">
            <div className="font-semibold">Explore</div>
            <ul className="text-sm mt-2 space-y-1 opacity-90">
              <li>
                <Link to="/" className="hover:underline">Home</Link>
              </li>
              <li>
                <Link to="/account" className="hover:underline">My Tours</Link>
              </li>
            </ul>
          </nav>

          {/* contact */}
          <div className="md:text-right">
            <div className="font-semibold">Contact</div>
            <p className="text-sm mt-2 opacity-90">
              <a href="mailto:CB014855@studnets.apiit.lk" className="hover:underline">
                CB014855@studnets.apiit.lk
              </a>
            </p>
          </div>
        </div>

        {/* bottom line */}
        <div className="mt-8 opacity-70 text-center text-sm">
          © {new Date().getFullYear()} EcoVenture Tours
        </div>
      </div>
    </footer>
  );
}
