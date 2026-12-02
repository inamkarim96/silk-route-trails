"use client";
import Link from "next/link";
import { useState } from "react";
import type { TourPackage } from "@/lib/types";
import { mediaUrl } from "@/lib/media";

export default function TourCard({ tour }: { tour: TourPackage }) {
  const [liked, setLiked] = useState(false);
  const price = tour.discountedPrice || tour.startingPrice;
  const hasDiscount = Boolean(tour.discountedPrice && tour.discountedPrice < tour.startingPrice);
  // Prefer the tour photo, then an extra tour photo, then the destination photo
  // so cards never go blank when an editor has only uploaded a destination image.
  const coverImage = tour.mainImage || tour.additionalImages?.[0] || tour.destinationImage || tour.coverImage;

  return (
    <article className="group bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 border border-gray-100/80 flex flex-col h-full relative">
      {/* Image Thumbnail with Overlay Badges */}
      <div className="relative h-56 sm:h-60 overflow-hidden bg-slate-900">
        {coverImage ? (
          <img
            src={mediaUrl(coverImage)}
            alt={tour.title}
            className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700 ease-out"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-tr from-[#0b1e36] to-[#1e6091] flex items-center justify-center text-5xl">
            🏔️
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
          <span className="bg-[#0b1e36]/90 backdrop-blur-md text-[#d4a017] text-[11px] font-bold px-2.5 py-1 rounded-full uppercase tracking-wider border border-white/10 shadow-sm">
            {tour.category || "Expedition"}
          </span>
          {tour.isFeatured && (
            <span className="bg-[#d4a017] text-[#0b1e36] text-[11px] font-extrabold px-2.5 py-1 rounded-full shadow-sm">
              ★ Featured
            </span>
          )}
          {hasDiscount && (
            <span className="bg-rose-600 text-white text-[11px] font-bold px-2 py-0.5 rounded-full shadow-sm animate-pulse">
              SALE
            </span>
          )}
        </div>

        {/* Wishlist Heart */}
        <button
          onClick={(e) => {
            e.preventDefault();
            setLiked(!liked);
          }}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/40 backdrop-blur-md flex items-center justify-center text-white hover:scale-110 active:scale-95 transition-all"
          aria-label="Save to wishlist"
        >
          <span className={`text-sm ${liked ? "text-rose-500" : "text-white/80"}`}>
            {liked ? "❤️" : "🤍"}
          </span>
        </button>

        {/* Bottom Image Metadata */}
        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white/95 text-xs font-medium">
          {tour.destinationName && (
            <span className="flex items-center gap-1 bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-lg">
              📍 {tour.destinationName}
            </span>
          )}
          <span className="flex items-center gap-1 bg-black/40 backdrop-blur-sm px-2.5 py-1 rounded-lg">
            ⏱ {tour.duration}
          </span>
        </div>
      </div>

      {/* Card Content Body */}
      <div className="p-5 flex-1 flex flex-col justify-between">
        <div>
          {/* Rating & Group size */}
          <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
            <span className="flex items-center gap-1 text-amber-500 font-bold">
              ★ 4.9 <span className="text-gray-400 font-normal">(38 reviews)</span>
            </span>
            <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium">
              👥 Max {tour.maxParticipants || 12} pax
            </span>
          </div>

          <h3 className="font-serif font-bold text-lg text-[#0b1e36] group-hover:text-[#1e6091] transition-colors line-clamp-1 mb-2 leading-snug">
            {tour.title}
          </h3>

          <p className="text-sm text-gray-600 line-clamp-2 leading-relaxed mb-4">
            {tour.shortDescription}
          </p>
        </div>

        {/* Footer with Price and Call to Action */}
        <div className="pt-3 border-t border-gray-100 flex items-center justify-between mt-auto">
          <div>
            <span className="text-[11px] text-gray-400 block uppercase font-medium">Starting From</span>
            <div className="flex items-baseline gap-1.5">
              <span className="text-xl font-extrabold text-[#0b1e36]">
                {tour.currency} {price?.toLocaleString()}
              </span>
              {hasDiscount && (
                <span className="text-xs text-gray-400 line-through">
                  {tour.startingPrice.toLocaleString()}
                </span>
              )}
            </div>
          </div>

          <Link
            href={`/tours/${tour.slug}`}
            className="btn-blue !py-2 !px-4 !text-xs font-bold"
          >
            Explore →
          </Link>
        </div>
      </div>
    </article>
  );
}
