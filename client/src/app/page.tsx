import { API_BASE } from "@/lib/serverApi";
import { mediaUrl } from "@/lib/media";
import { siteLink } from "@/lib/links";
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
          <h1 className="text-2xl font-serif font-bold text-[#0b1e36] mb-3">Site content unavailable</h1>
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
  const featuredToursSec: any = secMap.get("featured_tours");
  const featuredDestinationsSec: any = secMap.get("featured_destinations");
  const servicesSec: any = secMap.get("services");
  const testimonialsSec: any = secMap.get("testimonials");

  const heroFallback = (featuredDestinations || []).find(
    (destination: any) => destination.featuredImage || destination.gallery?.length
  );
  const heroImage =
    mediaUrl(hero?.imageUrl) ||
    mediaUrl(heroFallback?.featuredImage) ||
    mediaUrl(heroFallback?.gallery?.[0]);
  const whatsappDigits = String(settings?.whatsapp || "").replace(/[^0-9]/g, "");
  const trendingTags = (featuredDestinations || [])
    .slice(0, 5)
    .map((destination: any) => ({ label: destination.name, query: destination.name }))
    .filter((tag: { label?: string }) => Boolean(tag.label));

  return (
    <>
      {/* 1. HERO EXPEDITION BANNER */}
      <section className="relative min-h-[92vh] flex items-center justify-center overflow-hidden py-24 sm:py-32 bg-[#0b1e36]">
        {/* Background Image & Dramatic Overlays */}
        <div className="absolute inset-0 z-0">
          {heroImage && (
            <img
              src={heroImage}
              alt={hero?.title || settings?.companyName || ""}
              className="w-full h-full object-cover object-center scale-102 transition-transform duration-1000"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1e36] via-[#0b1e36]/55 to-[#0b1e36]/75" />
          <div className="absolute inset-0 bg-radial-gradient from-transparent to-[#0b1e36]/60" />
        </div>

        {/* Content Container */}
        <div className="relative z-10 container-main text-center text-white max-w-4xl mx-auto px-4">
          {/* Headline */}
          <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-extrabold mb-5 leading-[1.1] tracking-tight drop-shadow-md">
            {hero?.title || settings?.tagline || ""}
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-xl text-white/85 mb-8 max-w-2xl mx-auto font-normal leading-relaxed drop-shadow-sm">
            {hero?.subtitle || ""}
          </p>

          {/* Action CTAs */}
          {(hero?.buttonText || hero?.secondaryButtonText) && (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 mb-10">
              {hero?.buttonText && (
                <Link href={siteLink(hero?.buttonLink, "/tours")} className="btn-primary w-full sm:w-auto text-sm sm:text-base">
                  {hero.buttonText}
                </Link>
              )}
              {hero?.secondaryButtonText && (
                <Link href={siteLink(hero?.secondaryButtonLink, "/plan-trip")} className="btn-outline w-full sm:w-auto text-sm sm:text-base">
                  {hero.secondaryButtonText}
                </Link>
              )}
            </div>
          )}

          {/* Search Bar Widget */}
          <SearchBar trendingTags={trendingTags} />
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
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                {featuredToursSec?.title || "Featured Tours"}
              </h2>
              {featuredToursSec?.subtitle && (
                <p className="text-gray-500 text-base mt-1 max-w-lg">{featuredToursSec.subtitle}</p>
              )}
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
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                {featuredDestinationsSec?.title || "Destinations"}
              </h2>
              {featuredDestinationsSec?.subtitle && (
                <p className="text-gray-500 text-base mt-1 max-w-lg">{featuredDestinationsSec.subtitle}</p>
              )}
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
      {promo && (
      <section className="py-16 bg-white">
        <div className="container-main">
          <div className="bg-gradient-to-br from-[#0b1e36] via-[#16325c] to-[#1e6091] rounded-3xl p-8 sm:p-14 text-white shadow-2xl relative overflow-hidden">
            {promo.imageUrl && (
              <>
                <img
                  src={mediaUrl(promo.imageUrl)}
                  alt={promo.imageCaption || promo.title}
                  className="absolute inset-0 w-full h-full object-cover"
                  loading="lazy"
                />
                <div className="absolute inset-0 bg-[#0b1e36]/80" />
              </>
            )}
            {/* Background Accent Graphics */}
            <div className="absolute right-0 top-0 bottom-0 w-1/2 opacity-10 pointer-events-none hidden lg:block">
              <svg viewBox="0 0 400 400" className="w-full h-full" fill="currentColor">
                <circle cx="200" cy="200" r="180" />
              </svg>
            </div>

            <div className="max-w-2xl relative z-10">
              <h2 className="font-serif text-3xl sm:text-5xl font-bold leading-tight mb-4">
                {promo.title}
              </h2>
              {(promo.subtitle || promo.content) && (
                <p className="text-white/85 text-sm sm:text-base leading-relaxed mb-8">
                  {promo.subtitle || promo.content}
                </p>
              )}

              {promo.items && promo.items.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8 text-xs">
                  {promo.items.map((item: any, i: number) => (
                    <div key={i} className="bg-white/10 backdrop-blur-md rounded-2xl p-3.5 border border-white/10">
                      {item.icon && <div className="text-lg mb-1">{item.icon}</div>}
                      {item.title && <strong className="block text-white">{item.title}</strong>}
                      {item.description && <span className="text-white/70">{item.description}</span>}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-3">
                {promo.buttonText && (
                  <Link href={siteLink(promo.buttonLink, "/plan-trip")} className="btn-primary text-sm font-bold text-center">
                    {promo.buttonText}
                  </Link>
                )}
                {whatsappDigits && (
                  <a
                    href={`https://wa.me/${whatsappDigits}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-outline text-sm font-semibold text-center"
                  >
                    💬 WhatsApp
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
      )}

      {/* 6. LOGISTICS & TRAVEL SERVICES */}
      {services && services.length > 0 && (
        <section className="py-16 sm:py-24 bg-[#faf7f2]">
          <div className="container-main">
            <div className="text-center mb-12">
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                {servicesSec?.title || "Travel Services"}
              </h2>
              {servicesSec?.subtitle && (
                <p className="text-gray-500 text-base mt-1 max-w-xl mx-auto">{servicesSec.subtitle}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {services.slice(0, 6).map((s: any) => (
                <div
                  key={s._id}
                  className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-md transition-all border border-gray-100 flex flex-col justify-between"
                >
                  {s.image && (
                    <figure className="-mx-6 -mt-6 mb-5 overflow-hidden rounded-t-2xl">
                      <img src={mediaUrl(s.image)} alt={s.imageCaption || s.name} className="w-full h-40 object-cover" loading="lazy" />
                    </figure>
                  )}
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
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                {whyChoose.title}
              </h2>
              {whyChoose.subtitle && (
                <p className="text-gray-500 text-base mt-2 max-w-xl mx-auto">{whyChoose.subtitle}</p>
              )}
            </div>

            {whyChoose.imageUrl && (
              <div className="mb-12 rounded-3xl overflow-hidden border border-gray-100 shadow-sm">
                <img
                  src={mediaUrl(whyChoose.imageUrl)}
                  alt={whyChoose.imageCaption || whyChoose.title}
                  className="w-full h-56 sm:h-72 object-cover"
                  loading="lazy"
                />
              </div>
            )}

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
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#0b1e36]">
                {testimonialsSec?.title || "Customer Reviews"}
              </h2>
              {testimonialsSec?.subtitle && (
                <p className="text-gray-500 text-base mt-1 max-w-xl mx-auto">{testimonialsSec.subtitle}</p>
              )}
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
