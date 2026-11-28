import type { Metadata } from "next";

export const metadata: Metadata = { title: "About Us" };
const API = process.env.INTERNAL_API_URL || "http://localhost:5000/api";

async function getAbout() {
  try {
    const res = await fetch(`${API}/public/about`, { next: { revalidate: 30 } });
    return res.ok ? (await res.json()).data : null;
  } catch {
    return null;
  }
}

export default async function AboutPage() {
  const about = await getAbout();
  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">Our Mission & Story</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">About Silk Route Trails</h1>
        </div>
      </section>
      <section className="py-16 bg-white">
        <div className="container-main max-w-4xl">
          {about ? (
            <div className="space-y-10">
              <div>
                <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-3">{about.companyName}</h2>
                <p className="text-gray-700 leading-relaxed whitespace-pre-line text-base">{about.introduction}</p>
              </div>
              {about.history && (
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#1a3a5c] mb-3">Our History</h3>
                  <p className="text-gray-700 leading-relaxed whitespace-pre-line text-base">{about.history}</p>
                </div>
              )}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {about.mission && (
                  <div className="bg-[#faf8f4] rounded-xl p-6 border border-gray-100">
                    <h3 className="font-bold text-[#1a3a5c] mb-2 flex items-center gap-2">🎯 Our Mission</h3>
                    <p className="text-gray-700 text-sm leading-relaxed">{about.mission}</p>
                  </div>
                )}
                {about.vision && (
                  <div className="bg-[#faf8f4] rounded-xl p-6 border border-gray-100">
                    <h3 className="font-bold text-[#1a3a5c] mb-2 flex items-center gap-2">🔭 Our Vision</h3>
                    <p className="text-gray-700 text-sm leading-relaxed">{about.vision}</p>
                  </div>
                )}
              </div>
              {about.sustainabilityCommitments && (
                <div className="bg-emerald-50 rounded-xl p-6 border border-emerald-100">
                  <h3 className="font-bold text-emerald-900 mb-2">🌿 Sustainability & Community Commitments</h3>
                  <p className="text-emerald-800 text-sm leading-relaxed whitespace-pre-line">{about.sustainabilityCommitments}</p>
                </div>
              )}
              {about.registrationInfo && (
                <div className="text-xs text-gray-500 pt-4 border-t border-gray-100">
                  Registration & Licenses: {about.registrationInfo}
                </div>
              )}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-16">About content is being updated.</p>
          )}
        </div>
      </section>
    </>
  );
}