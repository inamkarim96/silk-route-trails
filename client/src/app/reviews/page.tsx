"use client";
import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";

export default function ReviewsPage() {
  const [reviews, setReviews] = useState<any[]>([]);
  const [form, setForm] = useState({ customerName: "", customerCountry: "", rating: 5, comment: "", tourName: "" });
  const [submitting, setSubmitting] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    apiFetch("/reviews", { skipAuth: true }).then(r => setReviews(r.data || [])).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg("");
    try {
      await apiFetch("/reviews", { method: "POST", body: JSON.stringify(form), skipAuth: true });
      setMsg("Thank you! Your review has been submitted for moderation.");
      setForm({ customerName: "", customerCountry: "", rating: 5, comment: "", tourName: "" });
    } catch (err: any) {
      setMsg(err.message || "Failed to submit review.");
    }
    setSubmitting(false);
  };

  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">Verified Feedback</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">Customer Testimonials</h1>
          <p className="text-white/80 mt-3 max-w-xl mx-auto">Read authentic travel stories from adventurers across the globe.</p>
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="container-main max-w-5xl">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-16">
            {reviews.map(r => (
              <div key={r._id} className="bg-[#faf8f4] rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col justify-between">
                <div>
                  <div className="text-[#c9a84c] text-lg mb-2">{"★".repeat(r.rating)}{"☆".repeat(5 - r.rating)}</div>
                  <p className="text-gray-700 italic text-sm mb-4">&ldquo;{r.comment}&rdquo;</p>
                </div>
                <div className="flex items-center gap-3 pt-3 border-t border-gray-200">
                  <div className="w-10 h-10 rounded-full bg-[#1a3a5c] text-white flex items-center justify-center font-bold text-sm">
                    {r.customerName?.charAt(0) || "T"}
                  </div>
                  <div>
                    <div className="font-bold text-sm text-[#1a3a5c]">{r.customerName}</div>
                    <div className="text-xs text-gray-500">{r.customerCountry} {r.tourName ? `· ${r.tourName}` : ""}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#f4f6fa] rounded-2xl p-8 max-w-xl mx-auto border border-gray-100">
            <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-2 text-center">Leave a Review</h2>
            <p className="text-gray-500 text-xs text-center mb-6">Have you travelled with us? Share your experience with future travellers.</p>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input value={form.customerName} onChange={e => setForm({...form, customerName: e.target.value})} placeholder="Your Name *" required className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white" />
              <input value={form.customerCountry} onChange={e => setForm({...form, customerCountry: e.target.value})} placeholder="Your Country (e.g. United Kingdom)" className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white" />
              <input value={form.tourName} onChange={e => setForm({...form, tourName: e.target.value})} placeholder="Tour Package Name (e.g. Hunza Autumn Odyssey)" className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white" />
              <div>
                <label className="text-xs font-semibold text-gray-600 block mb-1">Rating</label>
                <select value={form.rating} onChange={e => setForm({...form, rating: Number(e.target.value)})} className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white">
                  <option value={5}>⭐⭐⭐⭐⭐ (5/5 Exceptional)</option>
                  <option value={4}>⭐⭐⭐⭐ (4/5 Very Good)</option>
                  <option value={3}>⭐⭐⭐ (3/5 Average)</option>
                </select>
              </div>
              <textarea value={form.comment} onChange={e => setForm({...form, comment: e.target.value})} placeholder="Your Feedback *" rows={3} required className="w-full px-4 py-2.5 border border-gray-200 rounded-lg text-sm bg-white resize-none" />
              <button type="submit" disabled={submitting} className="btn-primary w-full justify-center !text-sm">
                {submitting ? "Submitting..." : "Submit Review"}
              </button>
              {msg && <p className="text-emerald-700 bg-emerald-50 p-2.5 rounded-lg text-xs font-medium text-center">{msg}</p>}
            </form>
          </div>
        </div>
      </section>
    </>
  );
}