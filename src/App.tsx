import { useState, useEffect } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { Login } from "./pages/Login";
import { AdminDashboard } from "./pages/AdminDashboard";
import { GuardDashboard } from "./pages/GuardDashboard";
import { Sidebar } from "./components/Sidebar";
import { Shield, Sparkles, AlertCircle, RefreshCw } from "lucide-react";
import { UserProfile } from "./types";

function SmartGuardApp() {
  const { userProfile, loading, logout } = useAuth();
  
  // Sandbox Bypass State Controllers
  const [sandboxRole, setSandboxRole] = useState<"admin" | "guard" | null>(null);
  
  // Tabs active state
  const [activeTab, setActiveTab] = useState("dashboard");

  // Default sandbox fallback user profiles
  const sandboxProfiles: Record<"admin" | "guard", UserProfile> = {
    admin: {
      uid: "sandbox_admin_user_1",
      email: "director@smartguard.id",
      displayName: "John Doe (Demo Controller)",
      role: "admin",
      status: "online",
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
    },
    guard: {
      uid: "guard_connor",
      email: "connor@smartguard.id",
      displayName: "Officer Sarah Connor",
      role: "guard",
      status: "online",
      siteId: "site_canary_wharf",
      siteName: "Canary Wharf Financial Tower",
      phoneNumber: "+44 7911 234567",
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
      latitude: 51.5054,
      longitude: -0.0210
    }
  };

  // Synchronize dynamic updates on roles
  const currentRole = sandboxRole || userProfile?.role;
  const currentProfile = sandboxRole ? sandboxProfiles[sandboxRole] : userProfile;

  // Track if bypass or authentication is active
  const isSignedIn = sandboxRole !== null || userProfile !== null;

  // Handle logout
  const handleSessionExit = async () => {
    if (sandboxRole) {
      setSandboxRole(null);
      setActiveTab("dashboard");
    } else {
      await logout();
    }
  };

  // Reset tab when role shifts to avoid orphans
  useEffect(() => {
    setActiveTab("dashboard");
  }, [currentRole]);

  // Loading Splash Screen
  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 flex flex-col items-center max-w-sm text-center shadow-2xl relative">
          <div className="bg-emerald-500/10 p-3.5 rounded-xl border border-emerald-500/30 text-emerald-400 mb-5 relative animate-spin-slow">
            <Shield className="w-8 h-8" />
            <span className="absolute inset-0 border border-emerald-500/30 rounded-xl animate-ping scale-110"></span>
          </div>
          <span className="text-white font-extrabold text-sm tracking-widest uppercase">Initializing Smart Guard</span>
          <span className="text-slate-400 text-xs mt-2 font-medium">Authenticating secure satellite channels...</span>
          <div className="w-24 h-1 bg-slate-800 rounded-full mt-6 overflow-hidden">
            <div className="w-1/2 h-full bg-gradient-to-r from-emerald-500 to-indigo-600 rounded-full animate-pulse"></div>
          </div>
        </div>
      </div>
    );
  }

  // Render Login page if not authenticated
  if (!isSignedIn || !currentRole || !currentProfile) {
    return <Login onBypass={(role) => setSandboxRole(role)} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row overflow-hidden relative font-sans">
      
      {/* SaaS Left Dashboard Sidebar */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        role={currentRole} 
      />

      {/* Primary Action Panel router stage */}
      <div className="flex-1 flex flex-col overflow-y-auto h-screen relative">
        
        {/* Sandbox Indicator Overlay Bar */}
        {sandboxRole && (
          <div className="bg-amber-500 text-slate-950 font-bold text-xs px-5 py-2.5 flex items-center justify-between shadow-lg relative z-20">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 animate-spin-slow" />
              <span>
                <strong>Sandbox Active:</strong> Simulating <strong>{currentRole === "admin" ? "HQ Administrator" : "Patrol Sentinel"}</strong> workspace. Click offline toggles and Presets to test alerts!
              </span>
            </div>
            <button
              onClick={handleSessionExit}
              className="bg-slate-900 hover:bg-slate-850 text-white hover:text-white px-3 py-1 font-extrabold rounded text-[10px] uppercase font-mono tracking-tight cursor-pointer"
            >
              Exit Sandbox
            </button>
          </div>
        )}

        {/* Dynamic Panel rendering */}
        {currentRole === "admin" ? (
          <AdminDashboard isSandbox={sandboxRole !== null} />
        ) : (
          <GuardDashboard isSandbox={sandboxRole !== null} />
        )}

      </div>

    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <SmartGuardApp />
    </AuthProvider>
  );
}
