import { API_BASE } from "@/lib/serverApi";
import { mediaUrl } from "@/lib/media";
import Link from "next/link";
import TourCard from "@/components/TourCard";
import DestinationCard from "@/components/DestinationCard";
import SearchBar from "@/components/SearchBar";

const API = API_BASE;

async function getBootstrap() {
  try {
    const res = await fetch(`${API}/public/bootstrap`, { next: { revalidate: 30, tags: ["homepage"] } });
    if (!res.ok) return null;
    return (await res.json()).data;
  } catch {
    return null;
  }
}

export default async function HomePage() {
  const data = await getBootstrap();

  if (!data) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="text-center p-8 bg-white rounded-3xl shadow-xl border border-gray-100 max-w-md mx-auto">
          <div className="text-4xl mb-3">🏔️</div>
          <h1 className="text-2xl font-serif font-bold text-[#0b1e36] mb-3">Silk Route Trails Pakistan</h1>
          <p className="text-gray-500 mb-6 text-sm">Please ensure the backend API server is running on port 5000.</p>
          <div className="flex justify-center gap-3">
            <Link href="/tours" className="btn-blue !text-xs">Browse Packages</Link>
            <Link href="/plan-trip" className="btn-primary !text-xs">Plan Custom Trip</Link>
          </div>
        </div>
      </div>
    );
  }

  const { settings, homepageSections, featuredDestinations, featuredTours, services, reviews, stats } = data;
  const secMap = new Map<string, any>((homepageSections || []).map((s: any) => [s.key, s]));
  const hero: any = secMap.get("hero");
  const whyChoose: any = secMap.get("why_choose_us");
  const promo: any = secMap.get("promo_banner");

  const heroImage = mediaUrl(hero?.imageUrl) || "https://images.unsplash.com/photo-1589182373726-e4f658ab50f0?auto=format&fit=crop&w=2000&q=80";
  const whatsappDigits = String(settings?.whatsapp || "").replace(/[^0-9]/g, "");

  return (
    <>
      {/* 1. HERO EXPEDITION BANNER */}
      <section className="relative min-h-[92vh] flex items-center justify-center overflow-hidden py-24 sm:py-32">
        {/* Background Image & Dramatic Overlays */}
        <div className="absolute inset-0 z-0">
          <img
            src={heroImage}
            alt="Karakoram Mountain Range"
            className="w-full h-full object-cover object-center scale-102 transition-transform duration-1000"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1e36] via-[#0b1e36]/55 to-[#0b1e36]/75" />
          <div className="absolute inset-0 bg-radial-gradient from-transparent to-[#0b1e36]/60" />
        </div>

        {/* Content Container */}
        <div className="relative z-10 container-main text-center text-white max-w-4xl mx-auto px-4">
          {/* Headline */}
          <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-extrabold mb-5 leading-[1.1] tracking-tight drop-shadow-md">
            {hero?.title || "Discover Pakistan. Experience Beyond Borders."}
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-xl text-white/85 mb-8 max-w-2xl mx-auto font-normal leading-relaxed drop-shadow-sm">
            {hero?.subtitle || "From the majestic peaks of K2 to the ancient valleys of Hunza — expertly guided adventures for travellers worldwide."}
          </p>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-10">
            <Link href={hero?.buttonLink || "/tours"} className="btn-primary w-full sm:w-auto text-sm sm:text-base">
              {hero?.buttonText || "Explore Tour Packages"}
            </Link>
            <Link href={hero?.secondaryButtonLink || "/plan-trip"} className="btn-outline w-full sm:w-auto text-sm sm:text-base">
              {hero?.secondaryButtonText || "Tailor-Made Itinerary →"}
            </Link>
          </div>

          {/* Search Bar Widget */}
          <SearchBar />
          {hero?.imageCaption && (
            <p className="mt-6 text-[11px] text-white/60 italic">{hero.imageCaption}</p>
          )}
        </div>
      </section>

      {/* 2. TRUST & STATS RIBBON */}
      <section className="bg-[#081526] text-white/80 py-5 border-y border-white/10">
        <div className="container-main">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center divide-x divide-white/10">
            <div className="px-2">
              <div className="text-xl sm:text-2xl font-bold font-serif text-[#d4a017]">
                {stats?.rating ? `★ ${stats.rating} / 5.0` : "★"}
              </div>
              <div className="text-[11px] uppercase tracking-wider text-white/60 mt-0.5">
                {stats?.reviews ? `${stats.reviews} Verified Reviews` : "Verified Reviews"}
              </div>
            </div>
            <div className="px-2">
              <div className="text-xl sm:text-2xl font-bold font-serif text-[#d4a017]">{stats?.destinations ?? 0}</div>
              <div className="text-[11px] uppercase tracking-wider text-white/60 mt-0.5">Destinations</div>
            </div>
            <div className="px-2">
              <div className="text-xl sm:text-2xl font-bold font-serif text-[#d4a017]">{stats?.tours ?? 0}</div>
              <div className="text-[11px] uppercase tracking-wider text-white/60 mt-0.5">Tour Packages</div>
            </div>
            <div className="px-2">
              <div className="text-xl sm:text-2xl font-bold font-serif text-[#d4a017]">
                {settings?.licenseAuthority || settings?.licenseNumber || "Licensed Operator"}
              </div>
              <div className="text-[11px] uppercase tracking-wider text-white/60 mt-0.5">
                {settings?.licenseNumber ? `License #${settings.licenseNumber}` : ""}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. FEATURED TOURS SECTION (Mobile-First Swipeable Carousel) */}
      <section className="py-16 sm:py-24 bg-white">
        <div className="container-main">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="section-label">Curated Expeditions</span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                Featured Tour Packages
              </h2>
              <p className="text-gray-500 text-base mt-1 max-w-lg">
                Handcrafted small-group and private departures across the Karakoram, Himalayas, and Hindukush.
              </p>
            </div>
            <Link href="/tours" className="hidden sm:inline-flex text-sm font-bold text-[#0b1e36] hover:text-[#b8860b] transition-colors items-center gap-1">
              View All Tours →
            </Link>
          </div>

          {featuredTours && featuredTours.length > 0 ? (
            <div className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-4 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {featuredTours.map((t: any) => (
                <div key={t._id} className="min-w-[280px] sm:min-w-[320px] snap-center">
                  <TourCard tour={t} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-12">No published tour packages yet.</p>
          )}

          <div className="mt-8 text-center sm:hidden">
            <Link href="/tours" className="btn-blue w-full justify-center text-sm">
              View All Tour Packages ({featuredTours?.length || 0}) →
            </Link>
          </div>
        </div>
      </section>

      {/* 4. TOP DESTINATIONS SECTION (Mobile-First Swipeable Carousel) */}
      <section className="py-16 sm:py-24 bg-[#faf7f2]">
        <div className="container-main">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4 mb-10">
            <div>
              <span className="section-label">Iconic Landscapes</span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                Explore Pakistan&apos;s Crown Jewels
              </h2>
              <p className="text-gray-500 text-base mt-1 max-w-lg">
                From fairy-tale alpine meadows to dramatic high-altitude desert plateaus.
              </p>
            </div>
            <Link href="/destinations" className="hidden sm:inline-flex text-sm font-bold text-[#0b1e36] hover:text-[#b8860b] transition-colors items-center gap-1">
              All Destinations →
            </Link>
          </div>

          {featuredDestinations && featuredDestinations.length > 0 ? (
            <div className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-4 no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 md:grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {featuredDestinations.slice(0, 8).map((d: any) => (
                <div key={d._id} className="min-w-[260px] sm:min-w-[300px] snap-center">
                  <DestinationCard dest={d} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-12">No published destinations yet.</p>
          )}

          <div className="mt-8 text-center sm:hidden">
            <Link href="/destinations" className="btn-blue w-full justify-center text-sm">
              Explore All Destinations →
            </Link>
          </div>
        </div>
      </section>

      {/* 5. INTERACTIVE CUSTOM TRIP PLANNER TEASER */}
      <section className="py-16 bg-white">
        <div className="container-main">
          <div className="bg-gradient-to-br from-[#0b1e36] via-[#16325c] to-[#1e6091] rounded-3xl p-8 sm:p-14 text-white shadow-2xl relative overflow-hidden">
            {/* Background Accent Graphics */}
            <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-10 pointer-events-none hidden lg:block">
              <svg viewBox="0 0 400 400" className="w-full h-full" fill="currentColor">
                <circle cx="200" cy="200" r="180" />
              </svg>
            </div>

            <div className="max-w-2xl relative z-10">
              <span className="text-[#d4a017] text-xs font-bold uppercase tracking-widest block mb-2">
                Tailor-Made Private Journeys
              </span>
              <h2 className="font-serif text-3xl sm:text-5xl font-bold leading-tight mb-4">
                Want a 100% Customized Pakistan Itinerary?
              </h2>
              <p className="text-white/85 text-sm sm:text-base leading-relaxed mb-8">
                Choose your travel dates, preferred vehicle (4x4 Land Cruiser or Luxury Van), hotel tier, and dream destinations. Our local expedition planners will send a personalized quotation within 24 hours.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8 text-xs">
                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
                  <div className="text-lg mb-1">🗺️</div>
                  <strong className="block text-white">1. Select Valleys</strong>
                  <span className="text-white/70">Hunza, Skardu, Kashmir</span>
                </div>
                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
                  <div className="text-lg mb-1">🚙</div>
                  <strong className="block text-white">2. Pick Logistics</strong>
                  <span className="text-white/70">Private 4x4, Guides & Hotels</span>
                </div>
                <div className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
                  <div className="text-lg mb-1">📋</div>
                  <strong className="block text-white">3. Direct Quote</strong>
                  <span className="text-white/70">Detailed day-by-day plan</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                <Link href="/plan-trip" className="btn-primary text-sm font-bold text-center">
                  Start Custom Trip Planner (2 mins) 🚀
                </Link>
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}?text=Hi! I want to consult regarding a custom Pakistan tour.`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline text-sm font-semibold text-center"
                  >
                    💬 Speak with Trip Expert
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. LOGISTICS & TRAVEL SERVICES */}
      {services && services.length > 0 && (
        <section className="py-16 sm:py-24 bg-[#faf7f2]">
          <div className="container-main">
            <div className="text-center mb-12">
              <span className="section-label">End-to-End Care</span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                Comprehensive Travel Services
              </h2>
              <p className="text-gray-500 text-base mt-1 max-w-xl mx-auto">
                Reliable mountain transport, licensed high-altitude porters, visa support, and hotel bookings.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {services.slice(0, 6).map((s: any) => (
                <div
                  key={s._id}
                  className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-md transition-all border border-gray-100 flex flex-col justify-between"
                >
                  <div>
                    <span className="bg-amber-50 text-[#b8860b] text-[11px] font-bold px-2.5 py-1 rounded-md uppercase">
                      {s.category}
                    </span>
                    <h3 className="font-serif font-bold text-xl text-[#0b1e36] mt-3 mb-2">
                      {s.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-600 leading-relaxed mb-4">
                      {s.description}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
                    <span className="font-bold text-xs sm:text-sm text-[#0b1e36]">
                      {s.pricingType === "fixed" && s.price
                        ? `From ${s.currency} ${s.price}`
                        : "Custom Quote / On Demand"}
                    </span>
                    <Link href={`/plan-trip?service=${encodeURIComponent(s.name)}`} className="text-xs font-bold text-[#0b1e36] hover:text-[#b8860b]">
                      Book Service →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 7. WHY TRAVEL WITH US */}
      {whyChoose?.items && whyChoose.items.length > 0 && (
        <section className="py-16 sm:py-24 bg-white">
          <div className="container-main">
            <div className="text-center mb-14">
              <span className="section-label">Trust & Excellence</span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                {whyChoose.title || "The Silk Route Trails Difference"}
              </h2>
              {whyChoose.subtitle && (
                <p className="text-gray-500 text-base mt-2 max-w-xl mx-auto">{whyChoose.subtitle}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {whyChoose.items.map((item: any, i: number) => (
                <div
                  key={i}
                  className="bg-[#faf7f2] rounded-2xl p-6 border border-gray-100 text-center hover:bg-white hover:shadow-lg transition-all"
                >
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-white shadow-sm flex items-center justify-center text-3xl mb-4 border border-gray-100">
                    {item.icon || "✨"}
                  </div>
                  <h3 className="font-bold text-base text-[#0b1e36] mb-2">{item.title}</h3>
                  <p className="text-xs sm:text-sm text-gray-600 leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 8. VERIFIED CUSTOMER REVIEWS */}
      {reviews && reviews.length > 0 && (
        <section className="py-16 sm:py-24 bg-[#faf7f2]">
          <div className="container-main">
            <div className="text-center mb-12">
              <span className="section-label">Real Traveler Experiences</span>
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                What Our Travellers Say
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {reviews.slice(0, 4).map((r: any) => (
                <div
                  key={r._id}
                  className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 flex flex-col justify-between"
                >
                  <div>
                    <div className="text-[#d4a017] text-lg mb-2">{"★".repeat(r.rating || 5)}</div>
                    <p className="text-gray-700 italic text-sm leading-relaxed mb-4">
                      &ldquo;{r.comment}&rdquo;
                    </p>
                  </div>
                  <div className="flex items-center gap-3 pt-3 border-t border-gray-100">
                    <div className="w-10 h-10 rounded-full bg-[#0b1e36] text-[#d4a017] flex items-center justify-center font-bold text-sm">
                      {r.customerName?.charAt(0) || "T"}
                    </div>
                    <div>
                      <div className="font-bold text-sm text-[#0b1e36]">{r.customerName}</div>
                      <div className="text-xs text-gray-500">
                        {r.customerCountry || "Global Traveller"} {r.tourName ? `· ${r.tourName}` : ""}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="text-center mt-10">
              <Link href="/reviews" className="btn-blue !text-xs !py-2.5 !px-5 font-bold">
                Read All Reviews & Submit Yours →
              </Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
