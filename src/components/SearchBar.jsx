export default function SearchBar({ value, onChange }) {
  return (
    <input
      type="search"
      name="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Search tours"
      aria-label="Search tours"
      enterKeyHint="search"
      autoComplete="off"
      className="border rounded px-3 py-2 w-full max-w-md bg-white"
    />
  );
}