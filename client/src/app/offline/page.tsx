"use client";

export default function OfflinePage() {
  return (
    <section className="min-h-[70vh] flex items-center justify-center bg-[#f4f6fa] px-4">
      <div className="text-center p-8 bg-white rounded-2xl shadow-sm border border-gray-100 max-w-md">
        <div className="text-6xl mb-4">📡</div>
        <h1 className="font-serif text-3xl font-bold text-[#1a3a5c] mb-3">You Are Currently Offline</h1>
        <p className="text-gray-500 text-sm leading-relaxed mb-6">
          It looks like your internet connection is unavailable. Don&apos;t worry — cached pages and offline tour guides are still accessible in this PWA app.
        </p>
        <button
          onClick={() => { if (typeof window !== "undefined") window.location.reload(); }}
          className="btn-primary !text-sm"
        >
          🔄 Try Reconnecting
        </button>
      </div>
    </section>
  );
}