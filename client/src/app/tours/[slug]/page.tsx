import { API_BASE } from "@/lib/serverApi";
import { mediaUrl } from "@/lib/media";
import Link from "next/link";
import type { Metadata } from "next";

const API = API_BASE;

async function getTour(slug: string) {
  try {
    const res = await fetch(`${API}/tour-packages/${slug}`, { next: { revalidate: 30 } });
    if (!res.ok) return null;
    return (await res.json()).data;
  } catch { return null; }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const tour = await getTour(slug);
  return {
    title: tour?.seoTitle || tour?.title || "Tour Package",
    description: tour?.seoDescription || tour?.shortDescription || "",
  };
}

export default async function TourDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tour = await getTour(slug);

  if (!tour) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-center p-8">
          <h1 className="text-3xl font-serif font-bold text-[#1a3a5c] mb-4">Tour Not Found</h1>
          <Link href="/tours" className="btn-blue">Browse All Tours</Link>
        </div>
      </div>
    );
  }

  const coverImage = tour.mainImage || tour.coverImage || tour.destinationImage || tour.additionalImages?.[0];

  return (
    <>
      {/* Header Banner */}
      <section className="relative h-[45vh] min-h-[360px] overflow-hidden bg-gray-900">
        {coverImage ? (
          <img src={mediaUrl(coverImage)} alt={tour.title} className="w-full h-full object-cover opacity-75" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#1a3a5c] to-[#2a7a8c]" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#1a3a5c] via-[#1a3a5c]/40 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-8">
          <div className="container-main text-white">
            <span className="bg-[#c9a84c] text-[#1a3a5c] text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">{tour.category}</span>
            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-bold mt-3">{tour.title}</h1>
            <div className="flex flex-wrap gap-4 mt-3 text-sm text-white/80">
              <span>📅 {tour.duration}</span>
              <span>📍 {tour.destinationName}</span>
              <span>💪 {tour.difficulty}</span>
              <span>👥 Max {tour.maxParticipants || 12} travellers</span>
            </div>
            {tour.mainImageCaption && (
              <p className="mt-2 text-xs text-white/70 italic">{tour.mainImageCaption}</p>
            )}
          </div>
        </div>
      </section>

      <section className="py-12 bg-white">
        <div className="container-main">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
            {/* Main Content */}
            <div className="lg:col-span-2 space-y-10">
              <div>
                <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-4">Overview</h2>
                <p className="text-gray-700 leading-relaxed whitespace-pre-line text-base">{tour.fullDescription || tour.shortDescription}</p>
              </div>

              {/* Day-by-Day Itinerary */}
              {tour.itineraryDays && tour.itineraryDays.length > 0 && (
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-6">Day-by-Day Itinerary</h2>
                  <div className="space-y-4">
                    {tour.itineraryDays.map((day: any) => (
                      <div key={day.dayNumber} className="bg-[#faf8f4] rounded-xl p-5 border border-gray-100">
                        <div className="flex items-center gap-3 mb-2">
                          <span className="bg-[#1a3a5c] text-white text-xs font-bold w-8 h-8 rounded-full flex items-center justify-center">D{day.dayNumber}</span>
                          <h3 className="font-bold text-[#1a3a5c] text-base">{day.title}</h3>
                        </div>
                        <p className="text-gray-600 text-sm ml-11">{day.description}</p>
                        {(day.meals || day.accommodation) && (
                          <div className="flex gap-4 mt-2 ml-11 text-xs text-gray-500">
                            {day.meals && <span>🍽 {day.meals}</span>}
                            {day.accommodation && <span>🏨 {day.accommodation}</span>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Photo Gallery */}
              {tour.additionalImages && tour.additionalImages.length > 0 && (
                <div>
                  <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-6">Photo Gallery</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {tour.additionalImages.map((src: string, i: number) => (
                      <figure key={i} className="rounded-2xl overflow-hidden border border-gray-100 bg-white shadow-sm">
                        <img src={mediaUrl(src)} alt={tour.additionalImageCaptions?.[i] || `${tour.title} photo ${i + 1}`} className="w-full h-52 object-cover" loading="lazy" />
                        {tour.additionalImageCaptions?.[i] && (
                          <figcaption className="px-4 py-2.5 text-xs text-gray-500 italic">{tour.additionalImageCaptions[i]}</figcaption>
                        )}
                      </figure>
                    ))}
                  </div>
                </div>
              )}

              {/* Inclusions / Exclusions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {tour.includedServices && tour.includedServices.length > 0 && (
                  <div className="bg-emerald-50 rounded-xl p-5 border border-emerald-100">
                    <h3 className="font-bold text-emerald-800 mb-3 text-sm uppercase tracking-wider">✅ What&apos;s Included</h3>
                    <ul className="space-y-2 text-sm text-emerald-700">
                      {tour.includedServices.map((s: string, i: number) => <li key={i}>• {s}</li>)}
                    </ul>
                  </div>
                )}
                {tour.excludedServices && tour.excludedServices.length > 0 && (
                  <div className="bg-rose-50 rounded-xl p-5 border border-rose-100">
                    <h3 className="font-bold text-rose-800 mb-3 text-sm uppercase tracking-wider">❌ Not Included</h3>
                    <ul className="space-y-2 text-sm text-rose-700">
                      {tour.excludedServices.map((s: string, i: number) => <li key={i}>• {s}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Sidebar Booking Card */}
            <div>
              <div className="bg-white rounded-2xl p-6 shadow-xl border border-gray-100 sticky top-24">
                <div className="text-center mb-6 pb-6 border-b border-gray-100">
                  <span className="text-xs text-gray-400 uppercase tracking-wider">Starting from</span>
                  <div className="text-3xl font-bold text-[#1a3a5c] font-serif mt-1">
                    {tour.currency} {(tour.discountedPrice || tour.startingPrice).toLocaleString()}
                  </div>
                  {tour.discountedPrice && tour.discountedPrice < tour.startingPrice && (
                    <span className="text-gray-400 line-through text-sm">{tour.currency} {tour.startingPrice.toLocaleString()}</span>
                  )}
                  <span className="block text-xs text-gray-500 mt-1">per person / all taxes included</span>
                </div>
                <div className="space-y-3 mb-6 text-sm">
                  <div className="flex justify-between py-1 border-b border-gray-50"><span className="text-gray-500">Duration</span><span className="font-medium text-gray-800">{tour.duration}</span></div>
                  <div className="flex justify-between py-1 border-b border-gray-50"><span className="text-gray-500">Difficulty</span><span className="font-medium text-gray-800">{tour.difficulty}</span></div>
                  <div className="flex justify-between py-1 border-b border-gray-50"><span className="text-gray-500">Destination</span><span className="font-medium text-gray-800">{tour.destinationName}</span></div>
                  <div className="flex justify-between py-1"><span className="text-gray-500">Max Capacity</span><span className="font-medium text-gray-800">{tour.maxParticipants || 12} travellers</span></div>
                </div>
                <Link href={`/plan-trip?package=${encodeURIComponent(tour.title)}`} className="btn-primary w-full justify-center text-base mb-3">Book This Tour</Link>
                <Link href="/contact" className="btn-blue w-full justify-center text-base !bg-gray-100 !text-[#1a3a5c] hover:!bg-gray-200">Ask a Question</Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}