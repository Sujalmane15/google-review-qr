"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Lock,
  ArrowRight,
  AlertCircle,
  Shield,
  Mail,
  User,
  Building,
  UserPlus,
  CheckCircle2,
  Eye,
  EyeOff,
  Phone,
  Sparkles,
  QrCode,
  ArrowLeft,
} from "lucide-react";

export default function LoginForm() {
  const router = useRouter();
  const [authMode, setAuthMode] = useState<"admin" | "client_login" | "client_register">("admin");

  // Form Fields
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [phone, setPhone] = useState("");

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setLoading(true);

    try {
      if (authMode === "client_register") {
        const res = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name,
            email,
            password,
            companyName,
            phone,
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Registration failed. Please check details.");
          setLoading(false);
          return;
        }

        setSuccess("Account registered successfully! Redirecting to dashboard...");
        setTimeout(() => {
          router.push("/dashboard");
          router.refresh();
        }, 1000);
        return;
      }

      // Login (Admin password or Client email/password)
      const payload =
        authMode === "admin"
          ? { password }
          : { email, password };

      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.error || "Authentication failed. Please verify credentials.");
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error. Please verify connection and try again.");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100 flex items-center justify-center p-3 sm:p-6 lg:p-10">
      {/* Outer Card: Single-column on mobile, Dual-column wide card on desktop */}
      <div className="w-full max-w-md md:max-w-4xl bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden flex flex-col md:flex-row transition-all">
        
        {/* Left Side: Desktop Branding & Features (Hidden on small phones, visible on md+) */}
        <div className="hidden md:flex md:w-5/12 bg-slate-900 text-white p-8 lg:p-10 flex-col justify-between relative overflow-hidden">
          {/* Subtle Ambient Glow */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-semibold text-slate-300 hover:text-white transition mb-8 group"
            >
              <ArrowLeft className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" />
              <span>Back to Home</span>
            </Link>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 bg-emerald-500/20 border border-emerald-500/30 rounded-2xl flex items-center justify-center text-emerald-400">
                <QrCode className="w-6 h-6" />
              </div>
              <div>
                <span className="font-bold tracking-tight text-white text-lg">RMSolution</span>
                <span className="block text-[11px] text-emerald-400 uppercase tracking-widest font-semibold">
                  Review & QR Platform
                </span>
              </div>
            </div>

            <h2 className="text-xl lg:text-2xl font-bold text-white leading-snug mb-3">
              Universal Business Review & Reputation Engine
            </h2>
            <p className="text-slate-400 text-xs lg:text-sm leading-relaxed mb-6">
              Generate dynamic QR codes for 1-tap Google reviews, smart AI-assisted review suggestions, and isolated industry profiles.
            </p>

            <div className="space-y-3 pt-4 border-t border-slate-800">
              <div className="flex items-start gap-2.5 text-xs text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Multi-industry: IT, Healthcare, Hospitality, Retail, and more.</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Independent Client Dashboards with strict account isolation.</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>AI suggestion drafting with zero fake reviews or hallucinated tags.</span>
              </div>
            </div>
          </div>

          <div className="relative z-10 mt-8 pt-4 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
            <span>© RMSolution Platform</span>
            <span className="text-emerald-400 font-medium">Production Ready</span>
          </div>
        </div>

        {/* Right Side / Mobile Main Form */}
        <div className="w-full md:w-7/12 p-5 sm:p-8 lg:p-10 flex flex-col justify-between">
          <div>
            {/* Top Bar for Mobile Phone: Back link and Logo */}
            <div className="flex md:hidden items-center justify-between mb-4 pb-2 border-b border-slate-100">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition py-1"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </Link>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-bold text-slate-800 tracking-tight">RMSolution QR</span>
              </div>
            </div>

            {/* Portal Title & Icon */}
            <div className="text-center sm:text-left mb-5">
              <div className="inline-flex w-10 h-10 sm:w-12 sm:h-12 bg-slate-900 text-white rounded-xl sm:rounded-2xl items-center justify-center mb-2.5 shadow-sm">
                {authMode === "client_register" ? (
                  <UserPlus className="w-5 h-5 text-emerald-400" />
                ) : authMode === "admin" ? (
                  <Shield className="w-5 h-5 text-emerald-400" />
                ) : (
                  <User className="w-5 h-5 text-emerald-400" />
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {authMode === "admin"
                  ? "Admin Master Portal"
                  : authMode === "client_login"
                  ? "Client Portal Sign In"
                  : "Register New Client"}
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm mt-1">
                {authMode === "admin"
                  ? "Universal category controls, audit logs, and global system administration."
                  : authMode === "client_login"
                  ? "Access your business profiles, manage QR codes, and view live review analytics."
                  : "Create an account to register your businesses and generate review QR codes."}
              </p>
            </div>

            {/* Responsive Tab Selector with Touch-Optimized Buttons */}
            <div className="grid grid-cols-3 bg-slate-100 p-1 rounded-xl mb-5 gap-1 border border-slate-200/60 touch-manipulation">
              <button
                type="button"
                onClick={() => {
                  setAuthMode("admin");
                  setError(null);
                }}
                className={`py-2 px-1 text-center font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 min-h-[40px] ${
                  authMode === "admin"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-200/50"
                }`}
              >
                <Shield className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">Admin</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMode("client_login");
                  setError(null);
                }}
                className={`py-2 px-1 text-center font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 min-h-[40px] ${
                  authMode === "client_login"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-200/50"
                }`}
              >
                <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">Client Sign In</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setAuthMode("client_register");
                  setError(null);
                }}
                className={`py-2 px-1 text-center font-bold text-xs rounded-lg transition-all flex items-center justify-center gap-1.5 min-h-[40px] ${
                  authMode === "client_register"
                    ? "bg-white text-slate-900 shadow-sm"
                    : "text-slate-500 hover:text-slate-900 hover:bg-slate-200/50"
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span className="truncate">New Client</span>
              </button>
            </div>

            {/* Error & Success Feedback Alerts */}
            {error && (
              <div className="mb-4 p-3 sm:p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700 animate-fadeIn">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {success && (
              <div className="mb-4 p-3 sm:p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-800 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{success}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-4">
              {authMode === "client_register" && (
                <>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                      Full Name / Owner Name *
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Kartik Patil"
                        className="w-full px-3.5 py-2.5 pl-10 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                      />
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Company Name
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="e.g. Kartik Restaurant"
                          className="w-full px-3.5 py-2.5 pl-10 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                        />
                        <Building className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Phone Number
                      </label>
                      <div className="relative">
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="e.g. +91 98765 43210"
                          className="w-full px-3.5 py-2.5 pl-10 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                        />
                        <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {authMode !== "admin" && (
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                    Client Email *
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@business.com"
                      autoComplete="email"
                      className="w-full px-3.5 py-2.5 pl-10 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                  {authMode === "admin" ? "Admin Master Password *" : "Password *"}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••••"
                    autoComplete={authMode === "client_register" ? "new-password" : "current-password"}
                    className="w-full px-3.5 py-2.5 pl-10 pr-10 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                  />
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    tabIndex={-1}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-3 p-0.5 text-slate-400 hover:text-slate-600 transition"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full mt-3 flex items-center justify-center gap-2 py-3.5 px-4 bg-slate-900 text-white font-bold text-sm sm:text-base rounded-xl hover:bg-slate-800 transition active:scale-95 disabled:opacity-50 shadow-md touch-manipulation min-h-[46px]"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>Processing...</span>
                  </>
                ) : authMode === "client_register" ? (
                  <>
                    <span>Create Client Account</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : authMode === "admin" ? (
                  <>
                    <span>Sign In to Admin Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <span>Sign In to Client Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Footer note */}
          <div className="mt-6 pt-4 border-t border-slate-100 text-center text-xs text-slate-400">
            {authMode === "admin" ? (
              <span>Admin access: full control over global categories, clients, and platform settings.</span>
            ) : (
              <span>Your account data and businesses are strictly isolated and private.</span>
            )}
          </div>
        </div>

      </div>
    </main>
  );
}
