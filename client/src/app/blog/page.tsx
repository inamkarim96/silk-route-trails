import { API_BASE } from "@/lib/serverApi";
import { mediaUrl } from "@/lib/media";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Travel Blog" };
const API = API_BASE;

async function getPosts() {
  try {
    const res = await fetch(`${API}/blog?status=published`, { next: { revalidate: 30, tags: ["blog"] } });
    return res.ok ? (await res.json()).data || [] : [];
  } catch {
    return [];
  }
}

export default async function BlogPage() {
  const posts = await getPosts();
  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">Guides & Field Stories</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">Travel Blog</h1>
          <p className="text-white/80 mt-3 max-w-xl mx-auto">Insider guides on Karakoram Highway, trekking safety, high-altitude preparation, and cultural etiquette.</p>
        </div>
      </section>
      <section className="py-16 bg-white min-h-[50vh]">
        <div className="container-main">
          {posts.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
              {posts.map((p: any) => (
                <article key={p._id} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow border border-gray-100 flex flex-col justify-between">
                  <div>
                    {p.featuredImage && (
                      <div className="h-48 overflow-hidden bg-gray-100">
                        <img src={mediaUrl(p.featuredImage)} alt={p.title} className="w-full h-full object-cover" />
                      </div>
                    )}
                    <div className="p-6">
                      <span className="section-label">{p.categoryName || "Travel Guide"}</span>
                      <h3 className="font-serif font-bold text-lg text-[#1a3a5c] mt-1 mb-2">{p.title}</h3>
                      <p className="text-sm text-gray-600 line-clamp-3">{p.excerpt || p.content?.slice(0, 150)}</p>
                    </div>
                  </div>
                  <div className="px-6 pb-6 pt-2 border-t border-gray-50 flex justify-between items-center text-xs text-gray-400">
                    <span>✍️ {p.authorName || "Editorial"}</span>
                    <span>{p.publishedAt ? new Date(p.publishedAt).toLocaleDateString() : ""}</span>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="text-center text-gray-500 py-16">No blog posts published yet.</p>
          )}
        </div>
      </section>
    </>
  );
}