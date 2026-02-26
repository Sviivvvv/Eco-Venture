import React from "react";
import { Moon, Sun } from "lucide-react";

export default function ThemeToggle() {
  const [isDark, setIsDark] = React.useState(false); // current theme

  // init from storage or system
  React.useEffect(() => {
    const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const saved = localStorage.theme;
    const dark = saved ? saved === "dark" : prefersDark;
    document.documentElement.classList.toggle("dark", dark);
    setIsDark(dark);
  }, []);

  // toggle + persist
  const toggle = () => {
    const next = !isDark;
    document.documentElement.classList.toggle("dark", next);
    localStorage.theme = next ? "dark" : "light";
    setIsDark(next);
  };

  // styles
  const btnStyle = isDark
    ? { backgroundColor: "#FBE6C2", borderColor: "#F3C67A", color: "#7A4E1D" } // light mode button
    : { backgroundColor: "#2B2A27", borderColor: "#3A3935", color: "#FDE68A" }; // dark mode button

  return (
    <button
      type="button"
      onClick={toggle}
      className="px-3 py-1.5 rounded-full flex items-center gap-2 border transition-colors"
      style={btnStyle}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-pressed={isDark}
      title={isDark ? "Light mode" : "Dark mode"}
    >
      {isDark ? (
        <Sun className="w-4 h-4" color="#F59E0B" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4" color="#FDE68A" aria-hidden="true" />
      )}
      <span className="text-xs font-medium">{isDark ? "Light" : "Dark"}</span>
    </button>
  );
}
