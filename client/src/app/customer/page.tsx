"use client";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { apiFetch, getUser, getToken, clearAuth, formatDate } from "@/lib/api";

export default function CustomerDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"requests" | "quotations" | "bookings">("requests");
  const [requests, setRequests] = useState<any[]>([]);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Payment modal state
  const [selectedBooking, setSelectedBooking] = useState<any>(null);
  const [paymentProvider, setPaymentProvider] = useState<"stripe" | "jazzcash" | "easypaisa">("stripe");
  const [paymentType, setPaymentType] = useState<"deposit" | "full">("deposit");
  const [paymentProcessing, setPaymentProcessing] = useState(false);
  const [paymentMsg, setPaymentMsg] = useState("");

  useEffect(() => {
    const u = getUser();
    const token = getToken();
    if (!token || !u) {
      router.push("/login");
      return;
    }
    setUser(u);
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [rRes, qRes, bRes] = await Promise.all([
        apiFetch("/custom-trip-requests/me").catch(() => ({ data: [] })),
        apiFetch("/quotations/me").catch(() => ({ data: [] })),
        apiFetch("/bookings/me").catch(() => ({ data: [] })),
      ]);
      setRequests(rRes.data || []);
      setQuotations(qRes.data || []);
      setBookings(bRes.data || []);
    } catch (err) {
      console.error("Failed to load customer data", err);
    }
    setLoading(false);
  };

  const handleAcceptQuotation = async (id: string) => {
    if (!confirm("Accept this quotation and create confirmed booking?")) return;
    try {
      await apiFetch(`/quotations/${id}/accept`, { method: "POST" });
      alert("Quotation accepted! Booking created.");
      loadData();
      setActiveTab("bookings");
    } catch (err: any) {
      alert(err.message || "Failed to accept quotation");
    }
  };

  const handleInitiatePayment = async () => {
    if (!selectedBooking) return;
    setPaymentProcessing(true);
    setPaymentMsg("");
    try {
      const res = await apiFetch("/payments/create", {
        method: "POST",
        body: JSON.stringify({
          bookingId: selectedBooking._id,
          provider: paymentProvider,
          paymentType,
        }),
      });

      if (paymentProvider === "stripe") {
        setPaymentMsg("Stripe clientSecret received: " + res.data.clientSecret + " (Redirecting to checkout...)");
      } else if (res.data.postUrl && res.data.formData) {
        // Automatically submit hidden form to JazzCash or Easypaisa gateway
        const form = document.createElement("form");
        form.method = "POST";
        form.action = res.data.postUrl;
        Object.entries(res.data.formData).forEach(([k, v]) => {
          const input = document.createElement("input");
          input.type = "hidden";
          input.name = k;
          input.value = String(v);
          form.appendChild(input);
        });
        document.body.appendChild(form);
        form.submit();
        return;
      }
    } catch (err: any) {
      setPaymentMsg(err.message || "Payment initiation failed.");
    }
    setPaymentProcessing(false);
  };

  return (
    <div className="min-h-screen bg-[#f4f6fa] py-12 px-4">
      <div className="container-main max-w-5xl">
        {/* Header */}
        <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-[#1a3a5c] text-white rounded-2xl flex items-center justify-center text-2xl font-serif font-bold">
              {user?.fullName?.charAt(0) || "C"}
            </div>
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#1a3a5c]">{user?.fullName}</h1>
              <p className="text-xs text-gray-500">{user?.email}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => router.push("/plan-trip")} className="btn-primary !text-xs !py-2 !px-4">
              + Plan New Trip
            </button>
            <button onClick={() => router.push("/profile")} className="btn-blue !bg-[#1a3a5c] !text-white !text-xs !py-2 !px-4 hover:!bg-[#24507a]">
              Profile
            </button>
            <button onClick={() => { clearAuth(); router.push("/login"); }} className="btn-blue !bg-gray-100 !text-gray-700 !text-xs !py-2 !px-4 hover:!bg-gray-200">
              Logout
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6 border-b border-gray-200 pb-2">
          <button
            onClick={() => setActiveTab("requests")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === "requests" ? "bg-[#1a3a5c] text-white" : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            🗺️ Trip Requests ({requests.length})
          </button>
          <button
            onClick={() => setActiveTab("quotations")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === "quotations" ? "bg-[#1a3a5c] text-white" : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            📋 Quotations ({quotations.length})
          </button>
          <button
            onClick={() => setActiveTab("bookings")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${
              activeTab === "bookings" ? "bg-[#1a3a5c] text-white" : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            🎒 Confirmed Bookings ({bookings.length})
          </button>
        </div>

        {/* Content */}
        {loading ? (
          <div className="text-center py-16 text-gray-500 text-sm">Loading your travel dashboard...</div>
        ) : (
          <div className="space-y-4">
            {activeTab === "requests" && (
              requests.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 text-center text-gray-500 border border-gray-100">
                  <p className="mb-4">You haven&apos;t submitted any custom trip requests yet.</p>
                  <button onClick={() => router.push("/plan-trip")} className="btn-primary !text-sm">Plan Your First Trip</button>
                </div>
              ) : (
                requests.map(r => (
                  <div key={r._id} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-[#1a3a5c]">{r.referenceNumber}</span>
                        <span className="bg-blue-50 text-blue-700 text-xs px-2.5 py-0.5 rounded-full font-semibold">{r.status}</span>
                      </div>
                      <div className="text-sm text-gray-600">
                        {r.destinationNames?.length ? `📍 ${r.destinationNames.join(", ")} · ` : ""}📅 {formatDate(r.startDate)} ({r.days} days, {r.travelers} pax)
                      </div>
                    </div>
                  </div>
                ))
              )
            )}

            {activeTab === "quotations" && (
              quotations.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 text-center text-gray-500 border border-gray-100">
                  No customized quotations prepared yet.
                </div>
              ) : (
                quotations.map(q => (
                  <div key={q._id} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-[#1a3a5c]">Quote #{q.referenceNumber}</span>
                        <span className="bg-amber-50 text-amber-800 text-xs px-2.5 py-0.5 rounded-full font-semibold">{q.status}</span>
                      </div>
                      <div className="text-2xl font-serif font-bold text-[#1a3a5c] my-1">
                        {q.currency} {q.finalPrice?.toLocaleString()}
                      </div>
                      <div className="text-xs text-gray-500">
                        Valid until {formatDate(q.validUntil)} · {q.conditions || "25% deposit required upon acceptance."}
                      </div>
                    </div>
                    {q.status === "sent" && (
                      <button onClick={() => handleAcceptQuotation(q._id)} className="btn-primary !text-sm">
                        Accept & Book Trip →
                      </button>
                    )}
                  </div>
                ))
              )
            )}

            {activeTab === "bookings" && (
              bookings.length === 0 ? (
                <div className="bg-white rounded-2xl p-12 text-center text-gray-500 border border-gray-100">
                  No confirmed bookings yet.
                </div>
              ) : (
                bookings.map(b => (
                  <div key={b._id} className="bg-white rounded-2xl p-6 border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-[#1a3a5c]">Booking #{b.bookingNumber}</span>
                        <span className="bg-emerald-50 text-emerald-800 text-xs px-2.5 py-0.5 rounded-full font-semibold">{b.status}</span>
                      </div>
                      <div className="text-sm text-gray-700 mt-2">
                        <strong>Total:</strong> {b.currency} {b.totalAmount?.toLocaleString()} ·
                        <strong> Paid:</strong> {b.currency} {(b.depositAmount || 0).toLocaleString()} ·
                        <strong className="text-rose-600"> Remaining:</strong> {b.currency} {(b.balanceAmount || b.totalAmount).toLocaleString()}
                      </div>
                    </div>
                    <div>
                      <button
                        onClick={() => setSelectedBooking(b)}
                        className="btn-primary !text-sm !py-2 !px-4"
                      >
                        💳 Pay Now (Stripe / JazzCash / Easypaisa)
                      </button>
                    </div>
                  </div>
                ))
              )
            )}
          </div>
        )}

        {/* Payment Modal */}
        {selectedBooking && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100">
              <div className="flex justify-between items-center mb-4">
                <h3 className="font-serif font-bold text-xl text-[#1a3a5c]">Make Payment</h3>
                <button onClick={() => setSelectedBooking(null)} className="text-gray-400 hover:text-gray-600 text-lg">✕</button>
              </div>

              <div className="bg-[#faf8f4] p-4 rounded-xl mb-4 text-sm space-y-1">
                <div>Booking: <strong>{selectedBooking.bookingNumber}</strong></div>
                <div>Total Amount: <strong>{selectedBooking.currency} {selectedBooking.totalAmount?.toLocaleString()}</strong></div>
                <div>Balance Due: <strong className="text-rose-600">{selectedBooking.currency} {(selectedBooking.balanceAmount || selectedBooking.totalAmount)?.toLocaleString()}</strong></div>
              </div>

              {/* Payment Type */}
              <div className="mb-4">
                <label className="text-xs font-semibold text-gray-700 block mb-2">Payment Option</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPaymentType("deposit")}
                    className={`p-2.5 rounded-xl border text-center text-xs font-semibold ${
                      paymentType === "deposit" ? "border-[#c9a84c] bg-[#c9a84c]/10 text-[#1a3a5c]" : "border-gray-200"
                    }`}
                  >
                    25% Deposit
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentType("full")}
                    className={`p-2.5 rounded-xl border text-center text-xs font-semibold ${
                      paymentType === "full" ? "border-[#c9a84c] bg-[#c9a84c]/10 text-[#1a3a5c]" : "border-gray-200"
                    }`}
                  >
                    Full Balance
                  </button>
                </div>
              </div>

              {/* Provider Selection */}
              <div className="mb-6">
                <label className="text-xs font-semibold text-gray-700 block mb-2">Select Payment Provider</label>
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => setPaymentProvider("stripe")}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between text-sm ${
                      paymentProvider === "stripe" ? "border-[#1a3a5c] bg-[#1a3a5c]/5 font-semibold" : "border-gray-200"
                    }`}
                  >
                    <span>💳 Credit / Debit Card (Stripe Connect)</span>
                    <span className="text-xs text-gray-400">USD/EUR/PKR</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentProvider("jazzcash")}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between text-sm ${
                      paymentProvider === "jazzcash" ? "border-[#1a3a5c] bg-[#1a3a5c]/5 font-semibold" : "border-gray-200"
                    }`}
                  >
                    <span>📱 JazzCash (Mobile Wallet / Card)</span>
                    <span className="text-xs text-rose-600 font-bold">Pakistan</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentProvider("easypaisa")}
                    className={`w-full p-3 rounded-xl border flex items-center justify-between text-sm ${
                      paymentProvider === "easypaisa" ? "border-[#1a3a5c] bg-[#1a3a5c]/5 font-semibold" : "border-gray-200"
                    }`}
                  >
                    <span>🟢 Easypaisa (Wallet / OTC)</span>
                    <span className="text-xs text-emerald-600 font-bold">Pakistan</span>
                  </button>
                </div>
              </div>

              <button
                onClick={handleInitiatePayment}
                disabled={paymentProcessing}
                className="btn-primary w-full justify-center !text-sm disabled:opacity-50"
              >
                {paymentProcessing ? "Connecting to Gateway..." : `Proceed with ${paymentProvider.toUpperCase()} →`}
              </button>

              {paymentMsg && (
                <div className="mt-3 text-xs p-3 rounded-lg bg-gray-50 text-gray-700 border border-gray-200 break-words">
                  {paymentMsg}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}