"use client";
import { useState, useEffect } from "react";
import { apiFetch } from "@/lib/api";
import type { CompanySettings } from "@/lib/types";

const DEFAULT_SEEDED_MAP_MARKERS = [
  "2zMzPCsDQyJzM3LjQiTiA3M8KwMDMnMTguNCJF",
  "2d73.0551!3d33.7104",
];

function getMapUrls(officeAddress?: string, googleMapsEmbedUrl?: string) {
  const cleanAddress = officeAddress?.trim();
  const cleanEmbed = googleMapsEmbedUrl?.trim();
  const isDefaultSeededMap = Boolean(
    cleanEmbed && DEFAULT_SEEDED_MAP_MARKERS.some((marker) => cleanEmbed.includes(marker))
  );

  const openInMapsUrl = cleanAddress
    ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(cleanAddress)}`
    : cleanEmbed || "";

  // Prefer explicit custom embed URLs, otherwise derive the embed map from officeAddress
  // so both the embedded pin and "Open in Maps" always reflect the current address.
  let embedUrl = "";
  if (cleanEmbed && !isDefaultSeededMap) {
    embedUrl = cleanEmbed;
  } else if (cleanAddress) {
    embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(cleanAddress)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  } else if (cleanEmbed) {
    embedUrl = cleanEmbed;
  }

  return { embedUrl, openInMapsUrl };
}

export default function ContactPage() {
  const [settings, setSettings] = useState<CompanySettings | null>(null);
  const [form, setForm] = useState({ name: "", email: "", phone: "", subject: "", message: "" });
  const [msg, setMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    apiFetch<{ data: CompanySettings }>("/public/settings", { skipAuth: true })
      .then(r => setSettings(r.data))
      .catch(() => {});
  }, []);

  const { embedUrl, openInMapsUrl } = getMapUrls(
    settings?.officeAddress,
    settings?.googleMapsEmbedUrl
  );

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setMsg("");
    try {
      await apiFetch("/contact", { method: "POST", body: JSON.stringify(form), skipAuth: true });
      setMsg("Thank you! Your inquiry has been received. Our team will contact you shortly.");
      setForm({ name: "", email: "", phone: "", subject: "", message: "" });
    } catch (err: any) {
      setMsg(err.message || "Failed to submit inquiry.");
    }
    setSubmitting(false);
  };

  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">24/7 Dedicated Support</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">Contact Us</h1>
          <p className="text-white/80 mt-3 max-w-xl mx-auto">Have questions about visa, safety, or custom tours? Reach out anytime.</p>
        </div>
      </section>
      <section className="py-16 bg-white">
        <div className="container-main max-w-5xl grid grid-cols-1 lg:grid-cols-2 gap-12">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-6">Head Office & Inquiries</h2>
            <div className="space-y-4 text-gray-700 text-sm">
              {settings?.phone && <div className="flex items-center gap-3">📞 <span>{settings.phone}</span></div>}
              {settings?.email && <div className="flex items-center gap-3">📧 <a href={`mailto:${settings.email}`} className="text-[#1a3a5c] font-medium hover:underline">{settings.email}</a></div>}
              {settings?.officeAddress && (
                <div className="flex items-center gap-3">
                  📍{" "}
                  <a
                    href={openInMapsUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#1a3a5c] font-medium hover:underline"
                  >
                    {settings.officeAddress}
                  </a>
                </div>
              )}
              {settings?.whatsapp && (
                <div className="flex items-center gap-3">
                  💬 <a href={`https://wa.me/${settings.whatsapp}`} target="_blank" rel="noopener noreferrer" className="text-emerald-600 font-semibold hover:underline">WhatsApp: +{settings.whatsapp}</a>
                </div>
              )}
            </div>
            {embedUrl && (
              <div className="mt-8">
                <div className="rounded-xl overflow-hidden h-64 border border-gray-200">
                  <iframe
                    src={embedUrl}
                    title={settings?.officeAddress ? `Map of ${settings.officeAddress}` : "Office Location Map"}
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    allowFullScreen
                    loading="lazy"
                  />
                </div>
                {openInMapsUrl && (
                  <div className="mt-2.5 flex justify-end">
                    <a
                      href={openInMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1a3a5c] hover:text-[#b8860b] hover:underline"
                    >
                      <span>Open in Google Maps</span>
                      <span aria-hidden="true">↗</span>
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-6">Send a Message</h2>
            <form onSubmit={handleSubmit} className="space-y-4">
              <input value={form.name} onChange={e => setForm({...form, name: e.target.value})} placeholder="Full Name *" required className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#c9a84c]/50 outline-none text-sm" />
              <input value={form.email} onChange={e => setForm({...form, email: e.target.value})} type="email" placeholder="Email *" required className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#c9a84c]/50 outline-none text-sm" />
              <input value={form.phone} onChange={e => setForm({...form, phone: e.target.value})} placeholder="Phone / WhatsApp" className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#c9a84c]/50 outline-none text-sm" />
              <input value={form.subject} onChange={e => setForm({...form, subject: e.target.value})} placeholder="Subject" className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#c9a84c]/50 outline-none text-sm" />
              <textarea value={form.message} onChange={e => setForm({...form, message: e.target.value})} placeholder="Your Message *" rows={4} required className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-[#c9a84c]/50 outline-none resize-none text-sm" />
              <button type="submit" disabled={submitting} className="btn-primary w-full justify-center text-sm disabled:opacity-50">
                {submitting ? "Sending..." : "Send Inquiry"}
              </button>
              {msg && <p className="text-emerald-700 bg-emerald-50 p-3 rounded-lg text-sm">{msg}</p>}
            </form>
          </div>
        </div>
      </section>
    </>
  );
}