"use client";
import { useEffect, useState } from "react";
import { apiFetch, getUser, setUser as saveUser } from "@/lib/api";

const ROLE_LABELS: Record<string, string> = {
  super_admin: "Super Administrator",
  admin: "Administrator",
  customer: "Customer",
};

const PERMISSION_LABELS: Record<string, string> = {
  "*": "Full system access",
  manage_content: "Manage content",
  manage_destinations: "Manage destinations",
  manage_packages: "Manage tour packages",
  manage_services: "Manage services",
  manage_settings: "Manage company settings",
  manage_customers: "Manage customers",
  manage_requests: "Manage trip requests",
  prepare_quotations: "Prepare quotations",
  manage_inquiries: "Manage inquiries",
  manage_media: "Manage media library",
  view_dashboard: "View dashboard",
  manage_own_account: "Manage own account",
  create_trip_request: "Create trip requests",
  view_own_requests: "View own requests",
  respond_quotation: "Respond to quotations",
};

type ProfileForm = {
  fullName: string;
  phone: string;
  whatsapp: string;
  country: string;
  address: string;
  preferences: string;
  title: string;
  department: string;
  specialization: string;
  languages: string;
  bio: string;
};

const emptyForm: ProfileForm = {
  fullName: "",
  phone: "",
  whatsapp: "",
  country: "",
  address: "",
  preferences: "",
  title: "",
  department: "",
  specialization: "",
  languages: "",
  bio: "",
};

function buildForm(user: any, profile: any): ProfileForm {
  const isCustomer = user?.roleName === "customer";
  return {
    ...emptyForm,
    fullName: profile?.fullName || user?.fullName || "",
    phone: profile?.phone || "",
    whatsapp: profile?.whatsapp || "",
    country: isCustomer ? profile?.country || "" : "",
    address: isCustomer ? profile?.address || "" : "",
    preferences: isCustomer ? profile?.preferences || "" : "",
    title: !isCustomer ? profile?.title || "" : "",
    department: !isCustomer ? profile?.department || "" : "",
    specialization: !isCustomer ? profile?.specialization || "" : "",
    languages: !isCustomer && Array.isArray(profile?.languages) ? profile.languages.join(", ") : "",
    bio: !isCustomer ? profile?.bio || "" : "",
  };
}

export default function ProfileSettings() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [user, setUserState] = useState<any>(null);
  const [profile, setProfile] = useState<any>({});
  const [form, setForm] = useState<ProfileForm>(emptyForm);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");

  const loadProfile = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await apiFetch<{ user: any; profile: any }>("/auth/me");
      setUserState(res.user);
      setProfile(res.profile || {});
      setForm(buildForm(res.user, res.profile));
    } catch (err: any) {
      if (!err?.isAuthError) setError(err.message || "Could not load your profile.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const isCustomer = user?.roleName === "customer";
  const isEnvManaged = Boolean(user?.passwordManagedByEnv);

  const update = (key: keyof ProfileForm, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const payload: Record<string, any> = {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        whatsapp: form.whatsapp.trim(),
      };
      if (isCustomer) {
        payload.country = form.country.trim();
        payload.address = form.address.trim();
        payload.preferences = form.preferences.trim();
      } else {
        payload.title = form.title.trim();
        payload.department = form.department.trim();
        payload.specialization = form.specialization.trim();
        payload.languages = form.languages
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        payload.bio = form.bio.trim();
      }

      const res = await apiFetch<{ user: any; profile: any }>("/auth/profile", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setUserState(res.user);
      setProfile(res.profile || {});
      setForm(buildForm(res.user, res.profile));
      const stored = getUser();
      if (stored) saveUser({ ...stored, ...res.user });
      setMessage("Profile updated successfully.");
    } catch (err: any) {
      if (!err?.isAuthError) setError(err.message || "Could not save your profile.");
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (event: React.FormEvent) => {
    event.preventDefault();
    setPasswordMessage("");
    setPasswordError("");
    if (passwordForm.newPassword.length < 8) {
      setPasswordError("New password must be at least 8 characters long.");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }
    setPasswordSaving(true);
    try {
      await apiFetch("/auth/change-password", {
        method: "POST",
        body: JSON.stringify({
          currentPassword: passwordForm.currentPassword,
          newPassword: passwordForm.newPassword,
        }),
      });
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
      setPasswordMessage("Password updated successfully.");
    } catch (err: any) {
      if (!err?.isAuthError) setPasswordError(err.message || "Could not change your password.");
    } finally {
      setPasswordSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center text-sm text-gray-500">
        Loading your profile…
      </div>
    );
  }

  const permissions: string[] = Array.isArray(user?.permissions) ? user.permissions : [];
  const input = "w-full p-3 border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#c9a84c]/40 outline-none";
  const label = "block text-xs font-semibold text-gray-700 mb-1";

  return (
    <div className="space-y-6">
      {error && (
        <div className="bg-rose-50 border border-rose-100 text-rose-700 text-sm font-semibold rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Identity summary */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 flex flex-col sm:flex-row sm:items-center gap-4">
        <div className="w-16 h-16 bg-[#1a3a5c] text-white rounded-2xl flex items-center justify-center text-2xl font-serif font-bold shrink-0">
          {form.fullName?.charAt(0) || "U"}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-serif text-xl font-bold text-[#1a3a5c] truncate">
            {form.fullName || user?.fullName}
          </h2>
          <p className="text-sm text-gray-500 truncate">{user?.email}</p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className="bg-[#1a3a5c]/10 text-[#1a3a5c] text-xs px-2.5 py-1 rounded-full font-bold">
              {ROLE_LABELS[user?.roleName] || user?.roleName}
            </span>
            {isCustomer && profile?.country && (
              <span className="bg-gray-100 text-gray-600 text-xs px-2.5 py-1 rounded-full font-semibold">
                {profile.country}
              </span>
            )}
            {!isCustomer && profile?.department && (
              <span className="bg-gray-100 text-gray-600 text-xs px-2.5 py-1 rounded-full font-semibold">
                {profile.department}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Profile form */}
      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1a3a5c]">
            {isCustomer ? "Personal & Travel Details" : "Staff Profile"}
          </h3>
          <p className="text-xs text-gray-500 mt-1">
            {isCustomer
              ? "Keep your contact details and travel preferences up to date so we can plan better trips for you."
              : "This information helps the team know your role and responsibilities."}
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={label}>Full name</label>
            <input
              value={form.fullName}
              onChange={(e) => update("fullName", e.target.value)}
              required
              className={input}
              placeholder="Your full name"
            />
          </div>
          <div>
            <label className={label}>Email address</label>
            <input value={user?.email || ""} readOnly disabled className={`${input} bg-gray-50 text-gray-500`} />
            <p className="text-[11px] text-gray-400 mt-1">Email is used to sign in and cannot be changed here.</p>
          </div>
          <div>
            <label className={label}>Phone number</label>
            <input
              value={form.phone}
              onChange={(e) => update("phone", e.target.value)}
              className={input}
              placeholder="+92 300 0000000"
            />
          </div>
          <div>
            <label className={label}>WhatsApp number</label>
            <input
              value={form.whatsapp}
              onChange={(e) => update("whatsapp", e.target.value)}
              className={input}
              placeholder="+92 300 0000000"
            />
          </div>

          {isCustomer ? (
            <>
              <div>
                <label className={label}>Country</label>
                <input
                  value={form.country}
                  onChange={(e) => update("country", e.target.value)}
                  className={input}
                  placeholder="Your country"
                />
              </div>
              <div>
                <label className={label}>Address</label>
                <input
                  value={form.address}
                  onChange={(e) => update("address", e.target.value)}
                  className={input}
                  placeholder="City, street or postal address"
                />
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Travel preferences</label>
                <textarea
                  value={form.preferences}
                  onChange={(e) => update("preferences", e.target.value)}
                  rows={3}
                  className={input}
                  placeholder="Preferred seasons, interests, dietary needs, mobility requirements…"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className={label}>Job title</label>
                <input
                  value={form.title}
                  onChange={(e) => update("title", e.target.value)}
                  className={input}
                  placeholder="Tour Coordinator"
                />
              </div>
              <div>
                <label className={label}>Department</label>
                <input
                  value={form.department}
                  onChange={(e) => update("department", e.target.value)}
                  className={input}
                  placeholder="Operations"
                />
              </div>
              <div>
                <label className={label}>Specialization</label>
                <input
                  value={form.specialization}
                  onChange={(e) => update("specialization", e.target.value)}
                  className={input}
                  placeholder="Northern Pakistan, trekking, family tours…"
                />
              </div>
              <div>
                <label className={label}>Languages</label>
                <input
                  value={form.languages}
                  onChange={(e) => update("languages", e.target.value)}
                  className={input}
                  placeholder="English, Urdu, Shina"
                />
                <p className="text-[11px] text-gray-400 mt-1">Separate multiple languages with commas.</p>
              </div>
              <div className="sm:col-span-2">
                <label className={label}>Short bio</label>
                <textarea
                  value={form.bio}
                  onChange={(e) => update("bio", e.target.value)}
                  rows={3}
                  className={input}
                  placeholder="A short description of your experience and responsibilities."
                />
              </div>
            </>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button type="submit" disabled={saving} className="btn-primary !text-sm disabled:opacity-60">
            {saving ? "Saving…" : "Save Profile"}
          </button>
          {message && <span className="text-xs font-bold text-emerald-600">{message}</span>}
        </div>
      </form>

      {/* Role & permissions */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-3">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1a3a5c]">Role & Permissions</h3>
          <p className="text-xs text-gray-500 mt-1">
            Your account role controls what you can access. Contact an administrator if this needs to change.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {permissions.length ? (
            permissions.map((permission) => (
              <span
                key={permission}
                className="bg-[#f4f6fa] border border-gray-200 text-[#1a3a5c] text-xs px-3 py-1.5 rounded-full font-semibold"
              >
                {PERMISSION_LABELS[permission] || permission.replace(/_/g, " ")}
              </span>
            ))
          ) : (
            <span className="text-xs text-gray-500">No permissions assigned.</span>
          )}
        </div>
      </div>

      {/* Password */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
        <div>
          <h3 className="font-serif text-lg font-bold text-[#1a3a5c]">Password</h3>
          <p className="text-xs text-gray-500 mt-1">
            Use at least 8 characters. You will stay signed in on this device after changing it.
          </p>
        </div>

        {isEnvManaged ? (
          <div className="bg-amber-50 border border-amber-100 text-amber-800 text-sm rounded-xl px-4 py-3">
            This administrator password is managed by the deployment environment
            (<code className="font-mono text-xs">ADMIN_PASSWORD</code>). Update that environment variable to change it.
          </div>
        ) : (
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className={label}>Current password</label>
                <input
                  type="password"
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                  required
                  className={input}
                  autoComplete="current-password"
                />
              </div>
              <div>
                <label className={label}>New password</label>
                <input
                  type="password"
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                  required
                  minLength={8}
                  className={input}
                  autoComplete="new-password"
                />
              </div>
              <div>
                <label className={label}>Confirm new password</label>
                <input
                  type="password"
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                  required
                  minLength={8}
                  className={input}
                  autoComplete="new-password"
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button type="submit" disabled={passwordSaving} className="btn-blue !text-sm disabled:opacity-60">
                {passwordSaving ? "Updating…" : "Change Password"}
              </button>
              {passwordMessage && <span className="text-xs font-bold text-emerald-600">{passwordMessage}</span>}
              {passwordError && <span className="text-xs font-bold text-rose-600">{passwordError}</span>}
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
