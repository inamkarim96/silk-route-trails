"use client";
import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import type { SearchResults } from "@/lib/types";

const TRENDING_TAGS = [
  { label: "Hunza Valley", query: "Hunza" },
  { label: "K2 Trek", query: "K2" },
  { label: "Fairy Meadows", query: "Fairy Meadows" },
  { label: "Skardu", query: "Skardu" },
  { label: "Jeep Safari", query: "Safari" },
];

export default function SearchBar() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResults | null>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const doSearch = (q: string) => {
    if (timer.current) clearTimeout(timer.current);
    if (!q.trim()) {
      setResults(null);
      setOpen(false);
      return;
    }
    timer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await apiFetch<{ data: SearchResults }>(
          `/search?q=${encodeURIComponent(q)}&limit=4`,
          { skipAuth: true }
        );
        setResults(res.data);
        setOpen(true);
      } catch {
        setResults(null);
      }
      setLoading(false);
    }, 250);
  };

  const handleTagClick = (tagQuery: string) => {
    setQuery(tagQuery);
    doSearch(tagQuery);
  };

  const indexLabels: Record<string, string> = {
    destinations: "📍 Destinations",
    "tour-packages": "🎒 Tour Packages",
    services: "🚐 Travel Services",
    blog: "📝 Field Guides",
  };

  return (
    <div ref={ref} className="w-full max-w-2xl mx-auto">
      {/* Search Input Box with Glassmorphism */}
      <div className="relative glass-panel-dark rounded-2xl p-1.5 shadow-2xl transition-all border border-white/20 focus-within:border-[#d4a017] focus-within:ring-2 focus-within:ring-[#d4a017]/40">
        <div className="relative flex items-center">
          <div className="pl-4 pr-2 text-[#d4a017]">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          <input
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              doSearch(e.target.value);
            }}
            onFocus={() => {
              if (query.trim() && results) setOpen(true);
            }}
            placeholder="Search valleys, treks, jeep safaris, hotels..."
            className="w-full py-3.5 pr-10 bg-transparent text-white placeholder-white/60 focus:outline-none text-sm sm:text-base font-medium"
          />

          {query && (
            <button
              onClick={() => {
                setQuery("");
                setResults(null);
                setOpen(false);
              }}
              className="absolute right-12 text-white/50 hover:text-white p-1 text-xs"
            >
              ✕
            </button>
          )}

          {loading ? (
            <div className="pr-4">
              <div className="w-5 h-5 border-2 border-[#d4a017] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => doSearch(query)}
              className="hidden sm:inline-flex items-center gap-1 bg-[#d4a017] hover:bg-[#e5b32a] text-[#0b1e36] text-xs font-bold px-4 py-2.5 rounded-xl transition-all shrink-0 mr-1"
            >
              Search
            </button>
          )}
        </div>
      </div>

      {/* Trending Quick Search Chips */}
      <div className="flex flex-wrap items-center justify-center gap-1.5 mt-3 text-xs text-white/80">
        <span className="text-white/60 text-[11px] mr-1 hidden sm:inline">Popular:</span>
        {TRENDING_TAGS.map((tag) => (
          <button
            key={tag.label}
            type="button"
            onClick={() => handleTagClick(tag.query)}
            className="px-2.5 py-1 rounded-full bg-white/10 hover:bg-white/20 text-white/90 text-[11px] font-medium border border-white/10 transition-colors backdrop-blur-sm"
          >
            {tag.label}
          </button>
        ))}
      </div>

      {/* Dropdown Live Results */}
      {open && results && (
        <div className="absolute left-4 right-4 sm:left-auto sm:right-auto sm:w-[672px] mt-2 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-50 max-h-[65vh] overflow-y-auto text-left animate-in fade-in slide-in-from-top-2">
          {(!results.results || results.results.filter((r) => r.hits && r.hits.length > 0).length === 0) ? (
            <div className="p-8 text-center text-gray-500 text-sm">
              <div className="text-3xl mb-2">🏔️</div>
              No matching journeys or places found for &ldquo;{query}&rdquo;.
              <div className="text-xs text-gray-400 mt-1">Try searching for Hunza, Skardu, Trekking, or 4x4.</div>
            </div>
          ) : (
            results.results
              .filter((r) => r.hits && r.hits.length > 0)
              .map((group) => (
                <div key={group.indexUid} className="border-b border-gray-100 last:border-0">
                  <div className="px-4 py-2 bg-slate-50 text-[11px] font-bold text-[#0b1e36] uppercase tracking-wider flex justify-between items-center">
                    <span>{indexLabels[group.indexUid] || group.indexUid}</span>
                    <span className="text-gray-400 font-normal">
                      {group.estimatedTotalHits || group.hits.length} result(s)
                    </span>
                  </div>
                  {group.hits.map((hit: any) => (
                    <button
                      key={hit._id || hit.id}
                      onClick={() => {
                        setOpen(false);
                        setQuery("");
                        const slug = hit.slug;
                        if (group.indexUid === "destinations") router.push(`/destinations/${slug}`);
                        else if (group.indexUid === "tour-packages") router.push(`/tours/${slug}`);
                        else if (group.indexUid === "blog") router.push(`/blog`);
                        else router.push(`/services`);
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-[#faf7f2] transition-colors flex items-center justify-between gap-3 border-b border-gray-50 last:border-0"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-[#0b1e36] text-sm truncate">
                          {hit.name || hit.title}
                        </div>
                        <div className="text-xs text-gray-500 truncate mt-0.5">
                          {hit.shortDescription || hit.excerpt || hit.description || ""}
                        </div>
                      </div>
                      {(hit.startingPrice || hit.price) && (
                        <span className="text-xs font-bold text-[#b8860b] whitespace-nowrap bg-amber-50 px-2 py-1 rounded">
                          {hit.currency || "USD"} {(hit.startingPrice || hit.price)?.toLocaleString()}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
              ))
          )}
        </div>
      )}
    </div>
  );
}
