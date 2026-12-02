import Link from "next/link";
import type { Destination } from "@/lib/types";
import { mediaUrl } from "@/lib/media";

export default function DestinationCard({ dest }: { dest: Destination }) {
  // Fall back to the API-derived cover (featured image, gallery photo, or the
  // admin's default card image) when no featured image is set.
  const coverImage = dest.coverImage || dest.featuredImage || dest.gallery?.[0];
  return (
    <Link href={`/destinations/${dest.slug}`} className="group block h-full">
      <article className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100 flex flex-col h-full">
        {/* Cover Image */}
        <div className="relative h-52 sm:h-56 overflow-hidden bg-slate-900">
          {coverImage ? (
            <img
              src={mediaUrl(coverImage)}
              alt={dest.name}
              className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700 ease-out"
              loading="lazy"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-tr from-[#0b1e36] to-[#1e6091] flex items-center justify-center text-4xl">
              📍
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />

          {/* Region Badge */}
          <div className="absolute top-3 left-3">
            <span className="bg-[#0b1e36]/90 backdrop-blur-md text-[#d4a017] text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border border-white/10">
              {dest.region}
            </span>
          </div>

          {/* Title & Altitude over image */}
          <div className="absolute bottom-3 left-3 right-3 text-white">
            <h3 className="font-serif font-bold text-xl drop-shadow-sm group-hover:text-[#f3c64c] transition-colors leading-tight">
              {dest.name}
            </h3>
            {dest.altitude && (
              <span className="text-xs text-white/80 font-medium drop-shadow-sm">
                ⛰ Altitude: {dest.altitude}
              </span>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="p-4 flex-1 flex flex-col justify-between">
          <p className="text-xs sm:text-sm text-gray-600 line-clamp-2 leading-relaxed mb-3">
            {dest.shortDescription}
          </p>

          <div className="pt-2.5 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>🗓 {dest.bestSeason || "All Year Round"}</span>
            <span className="text-[#0b1e36] font-bold group-hover:translate-x-0.5 transition-transform">
              View Guide →
            </span>
          </div>
        </div>
      </article>
    </Link>
  );
}
