"use client";
import { useState, useEffect } from "react";
import { apiFetch, getUser, getToken } from "@/lib/api";
import { useRouter } from "next/navigation";

export default function PlanTripPage() {
  const router = useRouter();
  const [destinations, setDestinations] = useState<any[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [step, setStep] = useState(1);
  const [form, setForm] = useState({
    destinationIds: [] as string[],
    startingLocation: "",
    startDate: "",
    endDate: "",
    adults: 2,
    children: 0,
    travelCategory: "Family",
    preferredAccommodation: "3-Star Hotel",
    transportationPreference: "Private 4x4 / Van",
    activities: [] as string[],
    serviceIds: [] as string[],
    estimatedBudget: "",
    specialRequirements: "",
    additionalInstructions: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    Promise.all([
      apiFetch("/destinations?status=published", { skipAuth: true }),
      apiFetch("/services?status=published", { skipAuth: true }),
    ]).then(([d, s]) => {
      setDestinations(d.data || []);
      setServices(s.data || []);
    }).catch(() => {});
  }, []);

  const toggleDest = (id: string) => setForm(f => ({
    ...f,
    destinationIds: f.destinationIds.includes(id) ? f.destinationIds.filter(x => x !== id) : [...f.destinationIds, id],
  }));

  const handleSubmit = async () => {
    if (!getToken()) {
      router.push("/login");
      return;
    }
    setSubmitting(true);
    try {
      const user = getUser();
      const startDate = new Date(form.startDate);
      const endDate = new Date(form.endDate);
      const days = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000));

      const res = await apiFetch("/custom-trip-requests", {
        method: "POST",
        body: JSON.stringify({
          ...form,
          days,
          travelers: form.adults + form.children,
          contactSnapshot: { fullName: user?.fullName || "Guest", email: user?.email || "", phone: user?.phone || "" },
        }),
      });
      setResult(res.data);
    } catch (err: any) {
      alert(err.message || "Failed to submit custom trip request.");
    }
    setSubmitting(false);
  };

  if (result) {
    return (
      <section className="min-h-[70vh] flex items-center justify-center bg-[#f4f6fa] py-16 px-4">
        <div className="bg-white rounded-2xl p-10 shadow-xl text-center max-w-lg border border-gray-100">
          <div className="text-5xl mb-4">🎉</div>
          <h2 className="font-serif text-2xl font-bold text-[#1a3a5c] mb-2">Trip Request Submitted!</h2>
          <p className="text-gray-600 mb-2">Reference Number: <strong className="text-[#1a3a5c]">{result.referenceNumber}</strong></p>
          <p className="text-sm text-gray-500 mb-6">Our trip coordinators are reviewing your preferences and will prepare a customized quotation with payment options.</p>
          <button onClick={() => router.push("/customer")} className="btn-primary">View in Customer Portal</button>
        </div>
      </section>
    );
  }

  return (
    <>
      <section className="bg-gradient-to-r from-[#1a3a5c] to-[#2a7a8c] py-20 text-white text-center">
        <div className="container-main">
          <span className="section-label !text-[#d4bc6a]">Tailor-Made Pakistan Journey</span>
          <h1 className="font-serif text-4xl sm:text-5xl font-bold mt-2">Plan Your Custom Trip</h1>
          <p className="text-white/80 mt-3 max-w-xl mx-auto">Tell us where you want to go and our local mountain experts will craft your personalized itinerary.</p>
        </div>
      </section>

      <section className="py-16 bg-white">
        <div className="container-main max-w-3xl">
          {/* Step indicator */}
          <div className="flex justify-center items-center gap-3 mb-10">
            {[1, 2, 3].map(s => (
              <div key={s} className="flex items-center gap-2">
                <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-sm ${step >= s ? "bg-[#1a3a5c] text-white" : "bg-gray-100 text-gray-400"}`}>{s}</div>
                {s < 3 && <div className={`w-12 h-1 rounded ${step > s ? "bg-[#1a3a5c]" : "bg-gray-200"}`} />}
              </div>
            ))}
          </div>

          {step === 1 && (
            <div className="space-y-6">
              <h2 className="font-serif text-xl font-bold text-[#1a3a5c]">1. Select Destinations & Dates</h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {destinations.map(d => (
                  <button
                    key={d._id}
                    type="button"
                    onClick={() => toggleDest(d._id)}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      form.destinationIds.includes(d._id)
                        ? "border-[#c9a84c] bg-[#c9a84c]/10 ring-2 ring-[#c9a84c]"
                        : "border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    <div className="font-semibold text-sm text-[#1a3a5c]">{d.name}</div>
                    <div className="text-xs text-gray-500">{d.region}</div>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">Starting Point *</label>
                  <input
                    value={form.startingLocation}
                    onChange={e => setForm({...form, startingLocation: e.target.value})}
                    placeholder="e.g. Islamabad"
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#c9a84c]/50"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">Start Date *</label>
                  <input
                    type="date"
                    value={form.startDate}
                    onChange={e => setForm({...form, startDate: e.target.value})}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#c9a84c]/50"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">End Date *</label>
                  <input
                    type="date"
                    value={form.endDate}
                    onChange={e => setForm({...form, endDate: e.target.value})}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-[#c9a84c]/50"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStep(2)}
                disabled={!form.destinationIds.length || !form.startDate || !form.endDate || !form.startingLocation}
                className="btn-primary !text-sm mt-4 disabled:opacity-40"
              >
                Next: Preferences →
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-6">
              <h2 className="font-serif text-xl font-bold text-[#1a3a5c]">2. Group Size & Preferences</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">Adults (12+ yrs) *</label>
                  <input type="number" min={1} value={form.adults} onChange={e => setForm({...form, adults: Number(e.target.value)})} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">Children (under 12 yrs)</label>
                  <input type="number" min={0} value={form.children} onChange={e => setForm({...form, children: Number(e.target.value)})} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm outline-none" />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">Preferred Accommodation</label>
                  <select value={form.preferredAccommodation} onChange={e => setForm({...form, preferredAccommodation: e.target.value})} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm outline-none">
                    <option>5-Star Luxury Resort</option>
                    <option>4-Star Hotel</option>
                    <option>3-Star Hotel</option>
                    <option>Traditional Guest House</option>
                    <option>Alpine Camping</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">Transportation</label>
                  <select value={form.transportationPreference} onChange={e => setForm({...form, transportationPreference: e.target.value})} className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm outline-none">
                    <option>Private 4x4 Prado / Land Cruiser</option>
                    <option>Private Hiace Van / Coaster</option>
                    <option>Self Drive SUV</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs font-semibold text-gray-700 block mb-1">Target Budget Range (optional)</label>
                  <input value={form.estimatedBudget} onChange={e => setForm({...form, estimatedBudget: e.target.value})} placeholder="e.g. $1,500 - $2,500" className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm outline-none" />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setStep(1)} className="btn-blue !bg-gray-100 !text-[#1a3a5c]">← Back</button>
                <button type="button" onClick={() => setStep(3)} className="btn-primary !text-sm">Next: Review & Submit →</button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-6">
              <h2 className="font-serif text-xl font-bold text-[#1a3a5c]">3. Review & Special Requests</h2>
              <div className="bg-[#faf8f4] rounded-xl p-5 border border-gray-100 text-sm space-y-2">
                <div><strong>Selected Destinations:</strong> {destinations.filter(d => form.destinationIds.includes(d._id)).map(d => d.name).join(", ")}</div>
                <div><strong>Dates:</strong> {form.startDate} to {form.endDate}</div>
                <div><strong>Party:</strong> {form.adults} Adults, {form.children} Children</div>
                <div><strong>Hotel Tier:</strong> {form.preferredAccommodation}</div>
                <div><strong>Vehicle:</strong> {form.transportationPreference}</div>
                {form.estimatedBudget && <div><strong>Budget:</strong> {form.estimatedBudget}</div>}
              </div>
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">Special Requirements / Dietary / High-Altitude Notes</label>
                <textarea
                  value={form.specialRequirements}
                  onChange={e => setForm({...form, specialRequirements: e.target.value})}
                  rows={3}
                  placeholder="e.g. Vegetarian food, need English-speaking mountain guide, photography focus..."
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-lg text-sm outline-none resize-none"
                />
              </div>
              <div className="flex gap-3 pt-4">
                <button type="button" onClick={() => setStep(2)} className="btn-blue !bg-gray-100 !text-[#1a3a5c]">← Back</button>
                <button type="button" onClick={handleSubmit} disabled={submitting} className="btn-primary !text-sm disabled:opacity-50">
                  {submitting ? "Submitting Request..." : "Submit Trip Request 🚀"}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}