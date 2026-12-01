"use client";
import { useState } from "react";

export default function WhatsAppFloat({ whatsapp }: { whatsapp?: string }) {
  const [hovered, setHovered] = useState(false);
  const number = whatsapp || "923001234567";
  const link = `https://wa.me/${number}?text=Hi! I am interested in your tour packages.`;

  return (
    <div
      className="fixed bottom-20 right-4 z-50 flex items-center gap-3 md:bottom-6 md:right-6"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {hovered && (
        <div className="bg-white shadow-xl rounded-lg px-4 py-2 text-sm font-semibold text-[#1a3a5c] border border-gray-100 whitespace-nowrap">
          Chat on WhatsApp
        </div>
      )}
      <a
        href={link}
        target="_blank"
        rel="noopener noreferrer"
        className="w-14 h-14 bg-emerald-500 hover:bg-emerald-600 text-white rounded-full flex items-center justify-center shadow-lg hover:shadow-xl transition-all text-2xl hover:scale-110"
        aria-label="WhatsApp"
      >
        💬
      </a>
    </div>
  );
}