import { Link } from "react-router-dom";

export default function CategoryCard({ id, title, subtitle }) {
  // link card to a category page
  return (
    <Link
      to={`/category/${id}`}
      aria-label={`Explore ${title} category`}
      className="block rounded-xl overflow-hidden shadow bg-ecoBrown text-white
                 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-white/80
                 transition-colors hover:bg-ecoBrown/90"
    >
      {/* title and short description */}
      <div className="p-5">
        <h3 className="text-lg font-semibold">{title}</h3>
        <p className="text-sm opacity-90">{subtitle}</p>
      </div>
    </Link>
  );
}
