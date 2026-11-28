import type { Metadata } from "next";

export const metadata: Metadata = { title: "Gallery" };
const API = process.env.INTERNAL_API_URL || "http://localhost:5000/api";

async function getGallery() {
  try {
    const res = await fetch(`${API}/gallery?published=true`, { next: { revalidate: 30 } });
    return res.ok ? (await res.json()).data || [] : [];
  } catch {
    return [];
  }
}

export default async function GalleryPage() {
  const items = await getGallery();
  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">Visual Journeys</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">Photo & Video Gallery</h1>
          <p className="text-white/80 mt-3 max-w-xl mx-auto">Explore the dramatic landscapes and vibrant communities across Pakistan.</p>
        </div>
      </section>
      <section className="py-16 bg-white min-h-[50vh]">
        <div className="container-main">
          {items.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {items.map((g: any) => (
                <div key={g._id} className="relative group rounded-xl overflow-hidden aspect-square bg-gray-100">
                  <img src={g.url} alt={g.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors flex items-end p-4">
                    <div className="text-white opacity-0 group-hover:opacity-100 transition-opacity">
                      <div className="font-bold text-sm">{g.title}</div>
                      <div className="text-xs text-[#c9a84c]">{g.category}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-16">Gallery photos are being curated.</p>
          )}
        </div>
      </section>
    </>
  );
}