import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { Shield, Lock, Radio, KeyRound, AlertCircle, ArrowRight } from "lucide-react";

interface LoginProps {
  onBypass: (role: "admin" | "guard") => void;
}

export const Login: React.FC<LoginProps> = ({ onBypass }) => {
  const { signInWithGoogle, loading } = useAuth();
  const [error, setError] = useState<string | null>(null);

  const handleGoogleLogin = async () => {
    setError(null);
    try {
      await signInWithGoogle();
    } catch (err: any) {
      setError(
        err.message || 
        "Google Authentication failed. Please configuration-check and try again."
      );
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center px-4 relative overflow-hidden">
      
      {/* Dynamic Grid Background Overlay */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#0f172a_1px,transparent_1px),linear-gradient(to_bottom,#0f172a_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_50%,#000_70%,transparent_100%)] opacity-25"></div>

      {/* Futuristic Glowing Ambient Orbs */}
      <div className="absolute top-1/4 left-1/4 w-96 h-96 bg-indigo-500/10 rounded-full blur-[100px] animate-pulse"></div>
      <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-emerald-500/5 rounded-full blur-[120px] animate-pulse"></div>

      <div className="relative w-full max-w-md z-10">
        
        {/* Main Shield Branding */}
        <div className="flex flex-col items-center mb-8">
          <div className="bg-emerald-500/10 p-4 rounded-2xl border-2 border-emerald-500/40 text-emerald-400 shadow-xl shadow-emerald-500/5 mb-4 animate-pulse">
            <Shield className="w-10 h-10" />
          </div>
          <h1 className="text-3xl font-black text-white tracking-tight text-center">
            SMART <span className="text-emerald-400">GUARD</span>
          </h1>
          <p className="text-sm text-slate-400 mt-2 text-center max-w-xs font-medium">
            Next-Gen GPS Geofencing &amp; Patrol Safety Verification MVP
          </p>
        </div>

        {/* Secure Form Body Container */}
        <div className="bg-slate-900/90 backdrop-blur border border-slate-800 rounded-2xl p-6.5 shadow-2xl shadow-black/80">
          <div className="flex items-center gap-2.5 mb-6.5 pb-4 border-b border-slate-800">
            <Lock className="w-5 h-5 text-emerald-400" />
            <h2 className="text-md font-bold text-white tracking-tight">Security Terminal Access</h2>
          </div>

          {error && (
            <div className="mb-5 bg-rose-500/10 border border-rose-500/30 text-rose-400 px-4 py-3 rounded-xl flex items-start gap-2.5 text-xs font-medium leading-relaxed">
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Primary Action Button: Google Authentication */}
          <button
            onClick={handleGoogleLogin}
            disabled={loading}
            className={`
              w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl text-sm font-bold tracking-tight text-white border transition-all duration-200
              ${loading 
                ? "bg-slate-800 border-slate-700 cursor-not-allowed opacity-50" 
                : "bg-indigo-600 border-indigo-500 hover:bg-indigo-500 shadow-lg shadow-indigo-600/20 active:scale-[0.98]"}
            `}
          >
            {loading ? (
              <div className="w-5 h-5 border-2 border-slate-400 border-t-white rounded-full animate-spin"></div>
            ) : (
              <svg xmlns="http://www.w3.org/2000/svg" className="w-4.5 h-4.5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
                <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
                <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" fill="#FBBC05"/>
                <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" fill="#EA4335"/>
              </svg>
            )}
            {loading ? "Initializing Secure Session..." : "Authorize via Google Account"}
          </button>

          <p className="text-[11px] text-slate-500 mt-4 text-center leading-relaxed">
            By authenticating, you establish a secure OAuth channel. Nonverified credentials sync automatically after initial check-on.
          </p>

          {/* Sandbox Bypass Container */}
          <div className="mt-8 pt-6 border-t border-slate-800">
            <span className="text-[11px] font-bold text-emerald-400 font-mono uppercase tracking-wider block mb-4.5 text-center">
              Sandbox Demonstration Bypass (No Credentials Needed)
            </span>
            
            <div className="grid grid-cols-1 gap-3">
              <button
                type="button"
                onClick={() => onBypass("admin")}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-750 text-white font-bold text-xs border border-slate-700/80 tracking-tight transition-all duration-150 group"
              >
                <div className="flex items-center gap-2.5">
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <span>HQ Controller (Administrator)</span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
              </button>

              <button
                type="button"
                onClick={() => onBypass("guard")}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-slate-800 hover:bg-slate-750 text-white font-bold text-xs border border-slate-700/80 tracking-tight transition-all duration-150 group"
              >
                <div className="flex items-center gap-2.5">
                  <Radio className="w-4 h-4 text-emerald-400 animate-pulse" />
                  <span>Active Patrol Sentinel (Guard)</span>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-400 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer Brand Info */}
        <div className="mt-8 text-center text-xs text-slate-600 font-medium">
          <p>© 2026 Smart Guard Sentinel Services. All Rights Reserved.</p>
          <p className="mt-1">Compliant with Zero-Trust &amp; Geofencing Security specifications.</p>
        </div>
      </div>
    </div>
  );
};
