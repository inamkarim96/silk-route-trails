import { API_BASE } from "@/lib/serverApi";
import { mediaUrl } from "@/lib/media";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Travel Services" };
const API = API_BASE;

async function getServices() {
  try {
    const res = await fetch(`${API}/services?status=published`, { next: { revalidate: 30, tags: ["services"] } });
    return res.ok ? (await res.json()).data || [] : [];
  } catch {
    return [];
  }
}

export default async function ServicesPage() {
  const services = await getServices();
  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">End-to-End Logistics</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">Travel Services</h1>
          <p className="text-white/80 mt-3 max-w-2xl mx-auto">
            From 4x4 off-road transport to high-altitude guiding and hotel reservations, we handle all logistics.
          </p>
        </div>
      </section>
      <section className="py-16 bg-white min-h-[50vh]">
        <div className="container-main">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((s: any) => (
              <div key={s._id} className="bg-white rounded-2xl p-6 shadow-sm hover:shadow-lg transition-shadow border border-gray-100 flex flex-col justify-between">
                {s.image && (
                  <figure className="-mx-6 -mt-6 mb-5 overflow-hidden">
                    <img src={mediaUrl(s.image)} alt={s.imageCaption || s.name} className="w-full h-48 object-cover" loading="lazy" />
                    {s.imageCaption && <figcaption className="px-6 py-2 text-xs text-gray-500 italic">{s.imageCaption}</figcaption>}
                  </figure>
                )}
                <div>
                  <span className="section-label">{s.category}</span>
                  <h3 className="font-serif font-bold text-xl text-[#1a3a5c] mt-1 mb-2">{s.name}</h3>
                  <p className="text-sm text-gray-600 mb-4">{s.description}</p>
                </div>
                <div className="m-6 mt-0 pt-4 border-t border-gray-50 flex items-center justify-between">
                  <span className="font-semibold text-[#1a3a5c] text-sm">
                    {s.pricingType === "fixed" && s.price ? `From ${s.currency} ${s.price}` : "Custom Quote"}
                  </span>
                  <Link href={`/plan-trip?service=${encodeURIComponent(s.name)}`} className="btn-blue !text-xs !py-1.5 !px-3">
                    Book Service
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
