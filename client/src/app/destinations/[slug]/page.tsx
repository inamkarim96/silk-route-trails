import { API_BASE } from "@/lib/serverApi";
import { mediaUrl } from "@/lib/media";
import Link from "next/link";
import TourCard from "@/components/TourCard";
import type { Metadata } from "next";

const API = API_BASE;

async function getDestination(slug: string) {
  try {
    const res = await fetch(`${API}/destinations/${slug}`, { next: { revalidate: 30 } });
    if (!res.ok) return null;
    return (await res.json()).data;
  } catch { return null; }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const dest = await getDestination(slug);
  return {
    title: dest?.seoTitle || dest?.name || "Destination",
    description: dest?.seoDescription || dest?.shortDescription || "",
  };
}

export default async function DestinationDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const dest = await getDestination(slug);

  if (!dest) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center p-8">
          <h1 className="text-3xl font-serif font-bold text-[#1a3a5c] mb-4">Destination Not Found</h1>
          <Link href="/destinations" className="btn-blue">Browse All Destinations</Link>
        </div>
      </div>
    );
  }

  const coverImage = dest.coverImage || dest.featuredImage || dest.gallery?.[0];

  return (
    <>
      <section className="relative h-[45vh] min-h-[360px] overflow-hidden bg-gray-900">
        {coverImage ? (
          <img src={mediaUrl(coverImage)} alt={dest.name} className="w-full h-full object-cover opacity-75" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1a3a5c] to-[#2a7a8c]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#1a3a5c] via-[#1a3a5c]/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-8">
          <div className="container-main text-white">
            <span className="bg-[#c9a84c] text-[#1a3a5c] text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">{dest.region}</span>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold mt-3">{dest.name}</h1>
            <div className="flex flex-wrap gap-4 mt-3 text-sm text-white/80">
              {dest.bestSeason && <span>🗓 Best Season: {dest.bestSeason}</span>}
              {dest.altitude && <span>⛰ Altitude: {dest.altitude}</span>}
              {dest.difficulty && <span>💪 Difficulty: {dest.difficulty}</span>}
            </div>
            {dest.featuredImageCaption && (
              <p className="mt-2 text-xs text-white/70 italic">{dest.featuredImageCaption}</p>
            )}
          </div>
        </div>
      </section>

      <section className="py-12 bg-white">
        <div className="container-main space-y-12">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-4">About {dest.name}</h2>
            <p className="text-gray-700 leading-relaxed text-base whitespace-pre-line">{dest.detailedDescription || dest.shortDescription}</p>
          </div>

          {dest.activities && dest.activities.length > 0 && (
            <div>
              <h3 className="font-serif text-xl font-bold text-[#1a3a5c] mb-4">Popular Activities</h3>
              <div className="flex flex-wrap gap-2">
                {dest.activities.map((a: string, i: number) => (
                  <span key={i} className="bg-[#faf8f4] border border-gray-200 text-[#1a3a5c] px-4 py-2 rounded-xl text-sm font-medium">
                    ✨ {a}
                  </span>
                ))}
              </div>
            </div>
          )}

          {dest.gallery && dest.gallery.length > 0 && (
            <div>
              <h3 className="font-serif text-xl font-bold text-[#1a3a5c] mb-4">Photo Gallery</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {dest.gallery.map((src: string, i: number) => (
                  <figure key={i} className="rounded-2xl overflow-hidden border border-gray-100 bg-white shadow-sm">
                    <img src={mediaUrl(src)} alt={dest.galleryCaptions?.[i] || `${dest.name} photo ${i + 1}`} className="w-full h-52 object-cover" loading="lazy" />
                    {dest.galleryCaptions?.[i] && (
                      <figcaption className="px-4 py-2.5 text-xs text-gray-500 italic">{dest.galleryCaptions[i]}</figcaption>
                    )}
                  </figure>
                ))}
              </div>
            </div>
          )}

          {dest.relatedPackages && dest.relatedPackages.length > 0 && (
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-6">Tours to {dest.name}</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                {dest.relatedPackages.map((t: any) => <TourCard key={t._id} tour={t} />)}
              </div>
            </div>
          )}

          <div className="bg-[#faf8f4] rounded-2xl p-8 border border-gray-100 flex flex-col md:flex-row items-center justify-between gap-6">
            <div>
              <h3 className="font-serif text-2xl font-bold text-[#1a3a5c]">Want a custom trip to {dest.name}?</h3>
              <p className="text-gray-600 mt-1">Our travel experts design personalized private itineraries.</p>
            </div>
            <Link href={`/plan-trip?dest=${encodeURIComponent(dest.name)}`} className="btn-primary whitespace-nowrap">
              Plan Custom Trip
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}