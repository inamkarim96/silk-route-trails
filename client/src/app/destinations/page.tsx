import { API_BASE } from "@/lib/serverApi";
import DestinationCard from "@/components/DestinationCard";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Destinations" };

const API = API_BASE;

async function getDestinations() {
  try {
    const res = await fetch(`${API}/destinations?status=published`, { next: { revalidate: 30, tags: ["destinations"] } });
    if (!res.ok) return [];
    return (await res.json()).data || [];
  } catch { return []; }
}

export default async function DestinationsPage() {
  const destinations = await getDestinations();

  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">Explore Pakistan</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">Destinations</h1>
          <p className="text-white/80 mt-3 max-w-2xl mx-auto">Discover breathtaking valleys, majestic alpine lakes, and ancient Silk Route stops.</p>
        </div>
      </section>

      <section className="py-16 bg-white min-h-[50vh]">
        <div className="container-main">
          {destinations.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {destinations.map((d: any) => <DestinationCard key={d._id} dest={d} />)}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-16">No published destinations available yet.</p>
          )}
        </div>
      </section>
    </>
  );
}