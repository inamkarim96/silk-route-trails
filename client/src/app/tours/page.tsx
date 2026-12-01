import { API_BASE } from "@/lib/serverApi";
import TourCard from "@/components/TourCard";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Tour Packages" };

const API = API_BASE;

async function getTours() {
  try {
    const res = await fetch(`${API}/tour-packages?status=published`, { next: { revalidate: 30, tags: ["tour-packages"] } });
    if (!res.ok) return [];
    return (await res.json()).data || [];
  } catch { return []; }
}

export default async function ToursPage() {
  const tours = await getTours();

  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">Curated Journeys</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">Tour Packages</h1>
          <p className="text-white/80 mt-3 max-w-2xl mx-auto">Explore handpicked tour packages across the Karakoram, Himalayas, and Hindukush ranges.</p>
        </div>
      </section>

      <section className="py-16 bg-white min-h-[50vh]">
        <div className="container-main">
          {tours.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {tours.map((t: any) => <TourCard key={t._id} tour={t} />)}
            </div>
          ) : (
            <div className="text-center py-16">
              <p className="text-gray-500 mb-4">No published tour packages available right now.</p>
            </div>
          )}
        </div>
      </section>
    </>
  );
}