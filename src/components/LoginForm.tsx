"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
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
  QrCode,
  ArrowLeft,
  Sparkles,
  KeyRound,
} from "lucide-react";

export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // Default to client_login so visitors on phone aren't greeted by Admin Master Password
  const initialMode = searchParams.get("mode") === "admin"
    ? "admin"
    : searchParams.get("mode") === "register"
    ? "client_register"
    : "client_login";

  const [authMode, setAuthMode] = useState<"admin" | "client_login" | "client_register">(initialMode);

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

  useEffect(() => {
    const mode = searchParams.get("mode");
    if (mode === "admin") setAuthMode("admin");
    else if (mode === "register") setAuthMode("client_register");
    else if (mode === "client") setAuthMode("client_login");
  }, [searchParams]);

  const handleQuickDemoFill = (type: "client" | "kartik" | "admin") => {
    setError(null);
    if (type === "admin") {
      setAuthMode("admin");
      setPassword("admin123");
    } else if (type === "kartik") {
      setAuthMode("client_login");
      setEmail("kartik@restaurant.com");
      setPassword("kartik123");
    } else {
      setAuthMode("client_login");
      setEmail("client@rmsolution.com");
      setPassword("client123");
    }
  };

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

        setSuccess("Account created successfully! Redirecting to dashboard...");
        setTimeout(() => {
          router.push("/dashboard");
          router.refresh();
        }, 800);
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
        setError(data.error || "Invalid credentials. Please verify and try again.");
        setLoading(false);
        return;
      }

      setSuccess("Logged in successfully! Redirecting...");
      setTimeout(() => {
        router.push("/dashboard");
        router.refresh();
      }, 500);
    } catch {
      setError("Network error. Please verify your connection and try again.");
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen w-full bg-gradient-to-b from-slate-100 via-slate-50 to-slate-100 flex items-center justify-center p-3 sm:p-6 lg:p-10">
      {/* Outer Card: Sleek mobile app card on phones, Wide dual-column card on desktop */}
      <div className="w-full max-w-md md:max-w-4xl bg-white rounded-2xl sm:rounded-3xl border border-slate-200/90 shadow-xl overflow-hidden flex flex-col md:flex-row transition-all">
        
        {/* Left Side: Desktop Branding & Features (Hidden on mobile phones, visible on md+) */}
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
              <span>Back to Business Directory</span>
            </Link>

            <div className="flex items-center gap-3 mb-6">
              <div className="w-11 h-11 bg-emerald-500/20 border border-emerald-500/30 rounded-2xl flex items-center justify-center text-emerald-400">
                <QrCode className="w-6 h-6" />
              </div>
              <div>
                <span className="font-bold tracking-tight text-white text-lg">RMSolution</span>
                <span className="block text-[11px] text-emerald-400 uppercase tracking-widest font-semibold">
                  Client & Review Portal
                </span>
              </div>
            </div>

            <h2 className="text-xl lg:text-2xl font-bold text-white leading-snug mb-3">
              Manage Your Business Google Review QR Codes
            </h2>
            <p className="text-slate-400 text-xs lg:text-sm leading-relaxed mb-6">
              Create an account or sign in to register your businesses, get production-ready review QR codes, and enable smart AI review suggestions.
            </p>

            <div className="space-y-3 pt-4 border-t border-slate-800">
              <div className="flex items-start gap-2.5 text-xs text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Private Client Dashboard: Only you see your businesses.</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Multi-Industry: Hotels, IT, Hospitals, Restaurants, Shops.</span>
              </div>
              <div className="flex items-start gap-2.5 text-xs text-slate-300">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>Instant QR download in high-res PNG and SVG formats.</span>
              </div>
            </div>
          </div>

          {/* Quick Demo Helper for Testing */}
          <div className="relative z-10 mt-8 pt-4 border-t border-slate-800/80">
            <span className="block text-[11px] uppercase tracking-wider text-slate-400 mb-2 font-semibold">
              Quick Test Autofill:
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => handleQuickDemoFill("kartik")}
                className="px-2.5 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
              >
                Kartik Restaurant
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemoFill("client")}
                className="px-2.5 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-lg transition"
              >
                RMSolution Client
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemoFill("admin")}
                className="px-2.5 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 text-emerald-400 rounded-lg transition"
              >
                Admin Master
              </button>
            </div>
          </div>
        </div>

        {/* Right Side / Mobile Main Form */}
        <div className="w-full md:w-7/12 p-4 sm:p-8 lg:p-10 flex flex-col justify-between">
          <div>
            {/* Mobile Top Navigation & Brand Header */}
            <div className="flex md:hidden items-center justify-between mb-4 pb-3 border-b border-slate-100">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition py-1"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Home</span>
              </Link>
              <div className="flex items-center gap-1.5 bg-slate-900 text-white px-2.5 py-1 rounded-xl shadow-xs">
                <QrCode className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-xs font-extrabold tracking-tight">RMSolution QR</span>
              </div>
            </div>

            {/* Portal Title & Subtitle */}
            <div className="text-center sm:text-left mb-4 sm:mb-6">
              <div className="inline-flex w-10 h-10 sm:w-12 sm:h-12 bg-slate-900 text-white rounded-xl sm:rounded-2xl items-center justify-center mb-2 shadow-sm">
                {authMode === "client_register" ? (
                  <UserPlus className="w-5 h-5 text-emerald-400" />
                ) : authMode === "admin" ? (
                  <Shield className="w-5 h-5 text-emerald-400" />
                ) : (
                  <User className="w-5 h-5 text-emerald-400" />
                )}
              </div>
              <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                {authMode === "client_login"
                  ? "Client Sign In / Login"
                  : authMode === "client_register"
                  ? "Create New Client Account"
                  : "Admin Master Portal"}
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm mt-1">
                {authMode === "client_login"
                  ? "अपने रजिस्टर्ड ईमेल और पासवर्ड से लॉगिन करें और अपना बिज़नेस QR मैनेज करें।"
                  : authMode === "client_register"
                  ? "नया क्लाइंट अकाउंट बनाएं (सिर्फ 1 मिनट में) और अपना बिज़नेस जोड़ें।"
                  : "Global multi-industry business administration & category management."}
              </p>
            </div>

            {/* Mobile-First Segment Tabs: Client Login vs New Client vs Admin */}
            <div className="bg-slate-100 p-1 rounded-xl mb-4 border border-slate-200/70 touch-manipulation">
              <div className="grid grid-cols-2 gap-1 mb-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("client_login");
                    setError(null);
                  }}
                  className={`py-2 px-2 text-center font-bold text-xs sm:text-sm rounded-lg transition-all flex items-center justify-center gap-1.5 min-h-[42px] ${
                    authMode === "client_login"
                      ? "bg-white text-slate-900 shadow-sm border border-slate-200/50"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                  }`}
                >
                  <User className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Client Login</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAuthMode("client_register");
                    setError(null);
                  }}
                  className={`py-2 px-2 text-center font-bold text-xs sm:text-sm rounded-lg transition-all flex items-center justify-center gap-1.5 min-h-[42px] ${
                    authMode === "client_register"
                      ? "bg-white text-slate-900 shadow-sm border border-slate-200/50"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                  }`}
                >
                  <UserPlus className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>New Client (Sign Up)</span>
                </button>
              </div>

              {/* Small discrete admin pill switch */}
              <div className="text-center pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === "admin" ? "client_login" : "admin");
                    setError(null);
                  }}
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded transition ${
                    authMode === "admin"
                      ? "bg-slate-900 text-white"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {authMode === "admin" ? "← Back to Client Sign In" : "⚙️ Switch to Admin Master"}
                </button>
              </div>
            </div>

            {/* Error & Success Feedback Alerts */}
            {error && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700 animate-fadeIn">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{error}</span>
              </div>
            )}

            {success && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-xs text-emerald-800 animate-fadeIn">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="leading-relaxed font-medium">{success}</span>
              </div>
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-3 sm:space-y-4">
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
                        placeholder="उदा. Kartik Patil"
                        className="w-full px-3.5 py-2.5 pl-10 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                      />
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3">
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Business / Company Name
                      </label>
                      <div className="relative">
                        <input
                          type="text"
                          value={companyName}
                          onChange={(e) => setCompanyName(e.target.value)}
                          placeholder="उदा. Kartik Restaurant & Bar"
                          className="w-full px-3.5 py-2.5 pl-10 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                        />
                        <Building className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1">
                        Phone Number (Optional)
                      </label>
                      <div className="relative">
                        <input
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="उदा. 9876543210"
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
                    Client Email Address *
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="उदा. kartik@restaurant.com"
                      autoComplete="email"
                      className="w-full px-3.5 py-2.5 pl-10 bg-slate-50 border border-slate-200 rounded-xl text-slate-900 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition"
                    />
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                  </div>
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    {authMode === "admin" ? "Admin Master Password *" : "Password *"}
                  </label>
                  {authMode === "client_register" && (
                    <span className="text-[11px] text-slate-400">Min 6 characters</span>
                  )}
                </div>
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
                className="w-full mt-3 flex items-center justify-center gap-2 py-3.5 px-4 bg-slate-900 text-white font-extrabold text-sm sm:text-base rounded-xl hover:bg-slate-800 transition active:scale-95 disabled:opacity-50 shadow-md touch-manipulation min-h-[48px]"
              >
                {loading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    <span>कृपया प्रतीक्षा करें...</span>
                  </>
                ) : authMode === "client_register" ? (
                  <>
                    <span>नया अकाउंट बनाएं (Register)</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : authMode === "admin" ? (
                  <>
                    <span>Sign In to Admin Dashboard</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                ) : (
                  <>
                    <span>क्लाइंट लॉगिन करें (Sign In)</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>

            {/* Quick Helper for Mobile Users */}
            <div className="md:hidden mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              {authMode === "client_login" ? (
                <>
                  <span>नया बिज़नेस जोड़ना है?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("client_register");
                      setError(null);
                    }}
                    className="font-bold text-emerald-600 hover:text-emerald-700 underline"
                  >
                    New Client बनाएं →
                  </button>
                </>
              ) : (
                <>
                  <span>पहले से अकाउंट है?</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode("client_login");
                      setError(null);
                    }}
                    className="font-bold text-emerald-600 hover:text-emerald-700 underline"
                  >
                    यहाँ लॉगिन करें →
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Footer note */}
          <div className="mt-5 pt-3 border-t border-slate-100 text-center text-[11px] text-slate-400">
            {authMode === "admin" ? (
              <span>Admin access: full control over global categories, clients, and platform settings.</span>
            ) : (
              <span>आपका क्लाइंट अकाउंट और बिज़नेस डेटा पूरी तरह सुरक्षित व प्राइवेट है।</span>
            )}
          </div>
        </div>

      </div>
    </main>
  );
}
