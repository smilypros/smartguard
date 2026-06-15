import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { SafetyMap } from "../components/SafetyMap";
import { 
  collection, 
  getDocs, 
  addDoc, 
  updateDoc, 
  doc, 
  onSnapshot, 
  query, 
  where, 
  serverTimestamp,
  deleteDoc
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { UserProfile, SecuritySite, SecurityAlert, AttendanceCheckin, SitePatrol } from "../types";
import { ZimbabweSiteOnboardingModal } from "../components/ZimbabweSiteOnboardingModal";
import { 
  Users, 
  MapPin, 
  AlertTriangle, 
  FileText, 
  Plus, 
  ShieldAlert, 
  RefreshCw, 
  CheckCircle, 
  Compass, 
  Map, 
  Clock, 
  UserPlus, 
  Briefcase,
  Search,
  Bell,
  Trash2,
  Printer,
  Sparkles,
  Activity,
  QrCode,
  Copy,
  Download,
  Phone,
  Calendar,
  User,
  History
} from "lucide-react";

interface AdminDashboardProps {
  isSandbox?: boolean;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({ isSandbox = false }) => {
  const { user, userProfile } = useAuth();
  
  // Dashboard Core State
  const [sites, setSites] = useState<SecuritySite[]>([]);
  const [guards, setGuards] = useState<UserProfile[]>([]);
  const [alerts, setAlerts] = useState<SecurityAlert[]>([]);
  const [checkins, setCheckins] = useState<AttendanceCheckin[]>([]);
  const [patrols, setPatrols] = useState<SitePatrol[]>([]);
  
  // Filter and Interactive Selection states
  const [selectedSiteId, setSelectedSiteId] = useState<string | null>(null);
  const [selectedGuardId, setSelectedGuardId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  
  // UI Panels
  const [activeSubTab, setActiveSubTab] = useState<"summary" | "map" | "guards" | "sites" | "alerts" | "reports">("summary");
  const [showAddSiteModal, setShowAddSiteModal] = useState(false);
  const [showZimbabweOnboarding, setShowZimbabweOnboarding] = useState(false);
  const [showAddGuardModal, setShowAddGuardModal] = useState(false);
  const [resolvingAlertId, setResolvingAlertId] = useState<string | null>(null);
  const [resolveNotes, setResolveNotes] = useState("");
  const [alertInnerTab, setAlertInnerTab] = useState<"all" | "sos">("all");
  const [loading, setLoading] = useState(false);

  // QR Modal States for checkpoint print/viewing
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrModalData, setQrModalData] = useState<{ siteName: string; siteId: string; checkpoint: string } | null>(null);
  const [copiedPayload, setCopiedPayload] = useState(false);

  // Form States for site creation
  const [newSiteName, setNewSiteName] = useState("");
  const [newSiteAddress, setNewSiteAddress] = useState("");
  const [newSiteLat, setNewSiteLat] = useState("-17.8252");
  const [newSiteLng, setNewSiteLng] = useState("31.0530");
  const [newSiteRadius, setNewSiteRadius] = useState("200");
  const [newSiteCheckpoints, setNewSiteCheckpoints] = useState("Gate A, Front Lobby, Guard Room, Rear Fence");

  // Form States for guard creation
  const [newGuardName, setNewGuardName] = useState("");
  const [newGuardEmail, setNewGuardEmail] = useState("");
  const [newGuardPhone, setNewGuardPhone] = useState("");
  const [newGuardSiteId, setNewGuardSiteId] = useState("");

  // Determine if we should read/write to mock storage
  const isLocalStorageMode = isSandbox || !user;

  // Initialize and Synchronize Data
  useEffect(() => {
    if (isLocalStorageMode) {
      // Load from Local Storage
      const cachedSites = localStorage.getItem("sg_sites");
      const cachedGuards = localStorage.getItem("sg_guards");
      const cachedAlerts = localStorage.getItem("sg_alerts");
      const cachedCheckins = localStorage.getItem("sg_checkins");
      const cachedPatrols = localStorage.getItem("sg_patrols");

      if (cachedSites) setSites(JSON.parse(cachedSites));
      if (cachedGuards) setGuards(JSON.parse(cachedGuards));
      if (cachedAlerts) setAlerts(JSON.parse(cachedAlerts));
      if (cachedCheckins) setCheckins(JSON.parse(cachedCheckins));
      if (cachedPatrols) setPatrols(JSON.parse(cachedPatrols));
    } else {
      // Connect to Live Firestore Observables (Real-Time Streams)
      setLoading(true);

      const unsubSites = onSnapshot(collection(db, "sites"), (snap) => {
        const list: SecuritySite[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as SecuritySite));
        setSites(list);
      }, (err) => handleFirestoreError(err, OperationType.LIST, "sites"));

      // Sync user profiles
      const unsubGuards = onSnapshot(query(collection(db, "users"), where("role", "==", "guard")), (snap) => {
        const list: UserProfile[] = [];
        snap.forEach((d) => list.push({ uid: d.id, ...d.data() } as UserProfile));
        setGuards(list);
      });

      // Sync active security alerts
      const unsubAlerts = onSnapshot(collection(db, "alerts"), (snap) => {
        const list: SecurityAlert[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as SecurityAlert));
        // Sort newest alert first
        list.sort((a,b) => b.createdAt.localeCompare(a.createdAt));
        setAlerts(list);
      });

      // Sync historical checkins
      const unsubCheckins = onSnapshot(collection(db, "checkins"), (snap) => {
        const list: AttendanceCheckin[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as AttendanceCheckin));
        list.sort((a,b) => b.checkInTime.localeCompare(a.checkInTime));
        setCheckins(list);
      });

      // Sync patrols
      const unsubPatrols = onSnapshot(collection(db, "patrols"), (snap) => {
        const list: SitePatrol[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as SitePatrol));
        setPatrols(list);
        setLoading(false);
      });

      return () => {
        unsubSites();
        unsubGuards();
        unsubAlerts();
        unsubCheckins();
        unsubPatrols();
      };
    }
  }, [isLocalStorageMode]);

  // Saves state changes to Local Storage inside sandbox mode
  const syncLocalCache = (key: string, data: any) => {
    localStorage.setItem(key, JSON.stringify(data));
  };

  // Seeding high-fidelity mockup database registers
  const handleBootstrapSeed = () => {
    // 1. Setup realistic Sites near central London
    const mockSites: SecuritySite[] = [
      {
        id: "site_london_eye",
        name: "London Eye Southbank Hub",
        address: "Riverside East, Waterloo, SE1 7PB",
        latitude: 51.5033,
        longitude: -0.1195,
        radius: 150,
        createdAt: new Date().toISOString(),
        checkpoints: ["Entry Gate alpha", "Lobby Desk", "Vip Terrace", "Substation Room"]
      },
      {
        id: "site_canary_wharf",
        name: "Canary Wharf Financial Tower",
        address: "25 Canada Square, London E14 5LQ",
        latitude: 51.5054,
        longitude: -0.0210,
        radius: 250,
        createdAt: new Date().toISOString(),
        checkpoints: ["North Entry", "Vault Entrance", "HVAC Station floor 4", "Rooftop Deck"]
      },
      {
        id: "site_heathrow",
        name: "Heathrow Sector 4 Air Depot",
        address: "Heathrow Airport Cargo Gate 9, Hounslow",
        latitude: 51.4700,
        longitude: -0.4543,
        radius: 400,
        createdAt: new Date().toISOString(),
        checkpoints: ["Cargo Check Gate", "Fuel Vault Alpha", "Hangar 9", "perimeter Fence C"]
      }
    ];

    // 2. Setup realistic guard list
    const mockGuards: UserProfile[] = [
      {
        uid: "guard_sanders",
        email: "sanders@smartguard.id",
        displayName: "Officer Greg Sanders",
        role: "guard",
        status: "online",
        siteId: "site_london_eye",
        siteName: "London Eye Southbank Hub",
        phoneNumber: "+44 7911 123456",
        createdAt: new Date().toISOString(),
        lastActive: new Date().toISOString(),
        latitude: 51.5031, // inside radius (inside)
        longitude: -0.1193
      },
      {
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
        latitude: 51.5090, // Out of bounds geofence violation!
        longitude: -0.0210
      },
      {
        uid: "guard_bond",
        email: "bond@smartguard.id",
        displayName: "Officer James Cooper",
        role: "guard",
        status: "offline",
        siteId: "site_heathrow",
        siteName: "Heathrow Sector 4 Air Depot",
        phoneNumber: "+44 7911 987654",
        createdAt: new Date().toISOString(),
        lastActive: new Date(Date.now() - 3600000).toISOString(),
        latitude: 51.4700,
        longitude: -0.4543
      }
    ];

    // 3. Setup checkins
    const mockCheckins: AttendanceCheckin[] = [
      {
        id: "checkin_sanders",
        guardId: "guard_sanders",
        guardName: "Officer Greg Sanders",
        siteId: "site_london_eye",
        siteName: "London Eye Southbank Hub",
        checkInTime: new Date(Date.now() - 7200000).toISOString(),
        status: "inside",
        latitude: 51.5031,
        longitude: -0.1193
      },
      {
        id: "checkin_connor",
        guardId: "guard_connor",
        guardName: "Officer Sarah Connor",
        siteId: "site_canary_wharf",
        siteName: "Canary Wharf Financial Tower",
        checkInTime: new Date(Date.now() - 14400000).toISOString(),
        status: "inside",
        latitude: 51.5054,
        longitude: -0.0210
      }
    ];

    // 4. Setup mock alerts (one SOS and one Geofence Violation)
    const mockAlerts: SecurityAlert[] = [
      {
        id: "alert_sos_greg",
        guardId: "guard_sanders",
        guardName: "Officer Greg Sanders",
        siteId: "site_london_eye",
        siteName: "London Eye Southbank Hub",
        type: "sos",
        status: "active",
        latitude: 51.5031,
        longitude: -0.1193,
        createdAt: new Date(Date.now() - 300000).toISOString(), // 5 min ago
        notes: "Intruder warning detected at VIP Terrace. Urgent inspection requested."
      },
      {
        id: "alert_viol_sarah",
        guardId: "guard_connor",
        guardName: "Officer Sarah Connor",
        siteId: "site_canary_wharf",
        siteName: "Canary Wharf Financial Tower",
        type: "geofence_violation",
        status: "active",
        latitude: 51.5090,
        longitude: -0.0210,
        createdAt: new Date(Date.now() - 900000).toISOString(), // 15 min ago
        notes: "Guard departed verified geofenced site boundary without checkout authorization."
      }
    ];

    const mockPatrols: SitePatrol[] = [
      {
        id: "patrol_greg",
        guardId: "guard_sanders",
        guardName: "Officer Greg Sanders",
        siteId: "site_london_eye",
        siteName: "London Eye Southbank Hub",
        status: "started",
        scannedCheckpoints: ["Entry Gate alpha", "Lobby Desk"],
        totalCheckpointsCount: 4,
        createdAt: new Date(Date.now() - 1800000).toISOString()
      }
    ];

    if (isLocalStorageMode) {
      // Local Storage Write
      setSites(mockSites);
      setGuards(mockGuards);
      setAlerts(mockAlerts);
      setCheckins(mockCheckins);
      setPatrols(mockPatrols);

      syncLocalCache("sg_sites", mockSites);
      syncLocalCache("sg_guards", mockGuards);
      syncLocalCache("sg_alerts", mockAlerts);
      syncLocalCache("sg_checkins", mockCheckins);
      syncLocalCache("sg_patrols", mockPatrols);

      alert("Demo Database successfully seeded in Sandbox Local Simulator!");
    } else {
      // Create documents sequentially in live Firebase!
      setLoading(true);
      try {
        // Clear old ones, write new ones
        mockSites.forEach(async (s) => {
          await addDoc(collection(db, "sites"), s);
        });
        mockGuards.forEach(async (g) => {
          await addDoc(collection(db, "users"), g);
        });
        mockAlerts.forEach(async (a) => {
          await addDoc(collection(db, "alerts"), a);
        });
        mockCheckins.forEach(async (c) => {
          await addDoc(collection(db, "checkins"), c);
        });
        mockPatrols.forEach(async (p) => {
          await addDoc(collection(db, "patrols"), p);
        });
        alert("Live Firebase database seeded with 3 new sites and mock records!");
      } catch (err) {
        alert("Firestore Seed failed. Verify firestore.rules and credentials: " + JSON.stringify(err));
      } finally {
        setLoading(false);
      }
    }
  };

  // Adding Site
  const handleAddSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSiteName || !newSiteRadius) return;

    const arrayCheckpoints = newSiteCheckpoints
      .split(",")
      .map((c) => c.trim())
      .filter((c) => c.length > 0);

    const siteObj: SecuritySite = {
      id: "site_" + Math.random().toString(36).substring(2, 9),
      name: newSiteName,
      address: newSiteAddress || "No registered address",
      latitude: parseFloat(newSiteLat),
      longitude: parseFloat(newSiteLng),
      radius: parseInt(newSiteRadius, 10),
      createdAt: new Date().toISOString(),
      checkpoints: arrayCheckpoints,
    };

    if (isLocalStorageMode) {
      const updated = [...sites, siteObj];
      setSites(updated);
      syncLocalCache("sg_sites", updated);
      setShowAddSiteModal(false);
      resetSiteForm();
    } else {
      try {
        await addDoc(collection(db, "sites"), {
          name: siteObj.name,
          address: siteObj.address,
          latitude: siteObj.latitude,
          longitude: siteObj.longitude,
          radius: siteObj.radius,
          createdAt: new Date().toISOString(),
          checkpoints: siteObj.checkpoints
        });
        setShowAddSiteModal(false);
        resetSiteForm();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, "sites");
      }
    }
  };

  const resetSiteForm = () => {
    setNewSiteName("");
    setNewSiteAddress("");
    setNewSiteLat("-17.8252");
    setNewSiteLng("31.0530");
    setNewSiteRadius("200");
    setNewSiteCheckpoints("Gate A, Front Lobby, Guard Room, Rear Fence");
  };

  const resetGuardForm = () => {
    setNewGuardName("");
    setNewGuardEmail("");
    setNewGuardPhone("");
    setNewGuardSiteId("");
  };

  // Create Guard Profile
  const handleAddGuard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGuardName || !newGuardEmail) return;

    const assignedSite = sites.find((s) => s.id === newGuardSiteId);
    
    // Position guard exactly on their site center or standard offset
    const guardObj: UserProfile = {
      uid: "guard_" + Math.random().toString(36).substring(2, 9),
      email: newGuardEmail,
      displayName: newGuardName,
      role: "guard",
      status: "offline",
      siteId: newGuardSiteId || undefined,
      siteName: assignedSite?.name || undefined,
      phoneNumber: newGuardPhone || undefined,
      createdAt: new Date().toISOString(),
      lastActive: new Date().toISOString(),
      latitude: assignedSite ? assignedSite.latitude : -17.8252,
      longitude: assignedSite ? assignedSite.longitude : 31.0530,
    };

    if (isLocalStorageMode) {
      const updated = [...guards, guardObj];
      setGuards(updated);
      syncLocalCache("sg_guards", updated);
      setShowAddGuardModal(false);
      resetGuardForm();
    } else {
      try {
        // Writes guard directly into Firestore
        await addDoc(collection(db, "users"), {
          uid: guardObj.uid,
          email: guardObj.email,
          displayName: guardObj.displayName,
          role: "guard",
          status: "offline",
          siteId: guardObj.siteId || null,
          siteName: guardObj.siteName || null,
          phoneNumber: guardObj.phoneNumber || null,
          createdAt: serverTimestamp(),
          lastActive: serverTimestamp(),
          latitude: guardObj.latitude,
          longitude: guardObj.longitude
        });
        setShowAddGuardModal(false);
        resetGuardForm();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, "users");
      }
    }
  };

  // Resolving alerts
  const handleResolveAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvingAlertId) return;

    if (isLocalStorageMode) {
      const updated = alerts.map((a) => {
        if (a.id === resolvingAlertId) {
          return {
            ...a,
            status: "resolved" as const,
            resolvedBy: userProfile?.displayName || "HQ Director",
            resolvedAt: new Date().toISOString(),
            notes: resolveNotes || "Alert reviewed and site declared secure."
          };
        }
        return a;
      });
      setAlerts(updated);
      syncLocalCache("sg_alerts", updated);
      setResolvingAlertId(null);
      setResolveNotes("");
    } else {
      try {
        const alertDocRef = doc(db, "alerts", resolvingAlertId);
        await updateDoc(alertDocRef, {
          status: "resolved",
          resolvedBy: userProfile?.displayName || "Admin Supervisor",
          resolvedAt: new Date().toISOString(),
          notes: resolveNotes || "Cleared."
        });
        setResolvingAlertId(null);
        setResolveNotes("");
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `alerts/${resolvingAlertId}`);
      }
    }
  };

  // Delete Site Action
  const handleDeleteSite = async (id: string) => {
    if (!window.confirm("Are you sure you want to decommission this site?")) return;
    if (isLocalStorageMode) {
      const updated = sites.filter((s) => s.id !== id);
      setSites(updated);
      syncLocalCache("sg_sites", updated);
    } else {
      try {
        await deleteDoc(doc(db, "sites", id));
      } catch (e) {
        console.error("Delete failed:", e);
      }
    }
  };

  // Delete Guard Node
  const handleDeleteGuard = async (uid: string) => {
    if (!window.confirm("Remove this security guard profile from HQ?")) return;
    if (isLocalStorageMode) {
      const updated = guards.filter((g) => g.uid !== uid);
      setGuards(updated);
      syncLocalCache("sg_guards", updated);
    } else {
      try {
        await deleteDoc(doc(db, "users", uid));
      } catch (e) {
        console.error("Delete failed:", e);
      }
    }
  };

  // Metric Calculation helper
  const totalGuards = guards.length;
  const activeGuards = guards.filter((g) => g.status === "online").length;
  const offlineGuards = guards.filter((g) => g.status === "offline").length;
  const activeAlerts = alerts.filter((a) => a.status === "active").length;

  const filteredGuards = guards.filter(
    (g) =>
      g.displayName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      g.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (g.siteName && g.siteName.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className="flex-1 bg-slate-50 min-h-screen text-slate-800 flex flex-col font-sans">
      
      {/* SaaS Admin Banner with Seed Buttons */}
      <header className="h-16 border-b border-gray-200 bg-white flex items-center justify-between px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <Clock className="w-5 h-5 text-gray-400" />
          <span className="text-xs font-semibold tracking-wider font-mono text-gray-500 uppercase">
            HQ SERVER TIME: {new Date().toLocaleTimeString()}
          </span>
          {isLocalStorageMode && (
            <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2.5 py-0.5 rounded-full border border-amber-200 animate-pulse">
              SANDBOX SIMULATOR
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleBootstrapSeed}
            className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-505 hover:to-indigo-505 text-white text-xs font-bold px-4 py-2 rounded-xl shadow-md cursor-pointer transition-all active:scale-95"
            title="Populates high-fidelity live tracking elements in 1 click"
          >
            <Sparkles className="w-4 h-4 text-emerald-300" />
            <span>Seed 1-Click Sandbox Data</span>
          </button>
        </div>
      </header>

      {/* Primary Dashboard Area */}
      <main className="p-6 lg:p-8 flex-1 max-w-7xl mx-auto w-full space-y-8">
        
        {/* TOP LEVEL BRAND SUMMARY CARD */}
        <div className="bg-slate-900 text-white rounded-2xl p-6 relative overflow-hidden shadow-xl border border-slate-800">
          <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl"></div>
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6 relative z-10">
            <div>
              <span className="text-xs font-bold tracking-widest text-emerald-400 font-mono uppercase">HQ Operational Command Centre</span>
              <h1 className="text-2.5xl font-black tracking-tight text-white mt-1">Smart Guard Control Desk</h1>
              <p className="text-slate-400 text-sm mt-1 max-w-xl">
                Real-time situational awareness. Circular high-resolution geofencing and active safety verification tracking across monitored sites.
              </p>
            </div>
            
            <div className="flex items-center gap-3.5 bg-slate-950/40 p-3.5 border border-slate-800 rounded-xl">
              <SecurityAlertIcon count={activeAlerts} />
              <div>
                <span className="text-[10px] text-slate-400 font-mono block uppercase">Status Condition</span>
                <span className="text-sm font-bold block text-white mt-0.5">
                  {activeAlerts > 0 ? `${activeAlerts} active alerts requiring review!` : "System clear. 0 outstanding check alerts."}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* METRICS ROW */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 shrink-0">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Total Guards</p>
            <p className="text-3xl font-bold text-slate-900">{totalGuards}</p>
            <p className="text-xs text-slate-400 mt-2 font-medium">HQ list roster</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm border-l-4 border-l-green-500">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Active On-Duty</p>
            <p className="text-3xl font-bold text-green-600">{activeGuards}</p>
            <p className="text-xs text-green-700 mt-2 font-medium">● Monitoring Active</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm border-l-4 border-l-slate-300">
            <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider mb-1">Off-Duty</p>
            <p className="text-3xl font-bold text-slate-700">{offlineGuards}</p>
            <p className="text-xs text-slate-400 mt-2 font-medium">Standby status</p>
          </div>

          <div className={`p-5 rounded-xl shadow-sm border-l-4 transition-all ${
            activeAlerts > 0 
              ? "bg-red-50 border-red-100 border-l-red-500"
              : "bg-white border-slate-200 border-l-slate-300"
          }`}>
            <p className={`${activeAlerts > 0 ? "text-red-700" : "text-slate-500"} text-xs font-semibold uppercase tracking-wider mb-1`}>Active Alerts</p>
            <p className={`text-3xl font-bold ${activeAlerts > 0 ? "text-red-650" : "text-slate-700"}`}>
              {activeAlerts < 10 ? `0${activeAlerts}` : activeAlerts}
            </p>
            <p className={`text-xs mt-2 font-bold uppercase ${activeAlerts > 0 ? "text-red-600 animate-pulse" : "text-slate-400"}`}>
              {activeAlerts > 0 ? "ACTION REQUIRED" : "System Clear"}
            </p>
          </div>
        </div>

        {/* SUBTAB CONTROLS */}
        <div className="flex border-b border-gray-200 gap-1 overflow-x-auto pb-px">
          <SubTabButton active={activeSubTab === "summary"} onClick={() => setActiveSubTab("summary")} label="Command Dashboard" icon={Activity} />
          <SubTabButton active={activeSubTab === "map"} onClick={() => setActiveSubTab("map")} label="Interactive Radar Map" icon={Map} />
          <SubTabButton active={activeSubTab === "guards"} onClick={() => setActiveSubTab("guards")} label="Guard Node Directory" icon={Users} />
          <SubTabButton active={activeSubTab === "sites"} onClick={() => setActiveSubTab("sites")} label="Security Sites (Geofence)" icon={MapPin} />
          <SubTabButton active={activeSubTab === "alerts"} onClick={() => setActiveSubTab("alerts")} label="Incident Alert Center" count={activeAlerts} icon={Briefcase} />
          <SubTabButton active={activeSubTab === "reports"} onClick={() => setActiveSubTab("reports")} label="Historical Logs & Reports" icon={FileText} />
        </div>

        {/* 1. CMD DASHBOARD VIEW */}
        {activeSubTab === "summary" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Live radar map widget */}
            <div className="col-span-1 lg:col-span-2 space-y-6">
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Compass className="text-indigo-600 w-5 h-5 animate-spin-slow" />
                    <h3 className="font-bold text-gray-800 text-lg">Dynamic Sentinel Watch-Map</h3>
                  </div>
                  <button 
                    onClick={() => setActiveSubTab("map")} 
                    className="text-indigo-600 hover:text-indigo-800 text-xs font-bold tracking-tight hover:underline flex items-center gap-1"
                  >
                    Expand Satellite Map View →
                  </button>
                </div>
                
                {/* Embedded Leaflet Radar component */}
                <SafetyMap 
                  sites={sites} 
                  guards={guards} 
                  alerts={alerts.filter((a) => a.status === "active")}
                  heightClass="h-[380px]"
                />
              </div>

              {/* Attendance quicklist */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
                <h3 className="font-bold text-gray-800 text-md flex items-center gap-2">
                  <Clock className="w-5 h-5 text-indigo-500" />
                  Recent Secure Check-In Log
                </h3>

                {checkins.length === 0 ? (
                  <div className="text-center py-8 border-2 border-dashed border-gray-200 rounded-xl bg-gray-50 text-gray-500 text-sm">
                    No active check-in logs found. Trigger the "Seed Sandbox Data" button to populate results instantly!
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm whitespace-nowrap">
                      <thead>
                        <tr className="border-b border-gray-150 text-gray-500 font-mono text-[11px] uppercase tracking-wider">
                          <th className="py-2.5 font-bold">Officer Node</th>
                          <th className="py-2.5 font-bold">Assigned Station</th>
                          <th className="py-2.5 font-bold">Checked In</th>
                          <th className="py-2.5 font-bold">Checked Out</th>
                          <th className="py-2.5 font-bold">Boundary Verification</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 font-sans text-gray-700">
                        {checkins.slice(0, 5).map((chk) => (
                          <tr key={chk.id} className="hover:bg-gray-50/50 transition-colors">
                            <td className="py-3 font-bold">{chk.guardName}</td>
                            <td className="py-3 font-semibold text-slate-600">{chk.siteName}</td>
                            <td className="py-3 font-mono text-xs">{new Date(chk.checkInTime).toLocaleString()}</td>
                            <td className="py-3 font-mono text-xs text-gray-400">
                              {chk.checkOutTime ? new Date(chk.checkOutTime).toLocaleString() : (
                                <span className="bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-100 text-[10px] font-bold">
                                  ACTIVE DUTY
                                </span>
                              )}
                            </td>
                            <td className="py-3">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                                chk.status === "inside" 
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-100" 
                                  : "bg-rose-50 text-rose-700 border-rose-100"
                              }`}>
                                {chk.status.toUpperCase()} GEOFENCE
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Incident desk sidebar */}
            <div className="space-y-6">
              
              {/* Alert Center Module */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-gray-800 text-md flex items-center gap-2">
                    <ShieldAlert className="w-5 h-5 text-rose-500 animate-pulse" />
                    Danger Hot-Stream
                  </h3>
                  <span className="bg-rose-100 text-rose-800 text-[10px] font-bold tracking-tight px-2 py-0.5 rounded-full">
                    {activeAlerts} REQUIRING HOVER
                  </span>
                </div>

                <div className="space-y-3.5 max-h-[420px] overflow-y-auto pr-1">
                  {alerts.filter((a) => a.status === "active").length === 0 ? (
                    <div className="text-center py-10 bg-slate-50 border-2 border-dashed border-gray-200 rounded-xl text-gray-400 text-xs font-semibold">
                      ☀️ HQ Clear. No active warnings found.
                    </div>
                  ) : (
                    alerts.filter((a) => a.status === "active").map((alt) => (
                      <div 
                        key={alt.id} 
                        className={`p-4 rounded-xl border relative transition-all duration-250 ${
                          alt.type === "sos" 
                            ? "bg-rose-50/75 border-rose-200/90 shadow-sm shadow-rose-500/5 animate-pulse-slow" 
                            : "bg-amber-50/75 border-amber-200/90"
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <span className={`text-[9px] font-bold px-1.5 py-0.2 rounded uppercase tracking-wider ${
                              alt.type === "sos" ? "bg-rose-600 text-white" : "bg-amber-500 text-white"
                            }`}>
                              {alt.type.replace("_", " ")}
                            </span>
                            <h4 className="font-extrabold text-gray-900 mt-1.5 text-xs">{alt.guardName}</h4>
                          </div>
                          <span className="text-[10px] font-mono font-medium text-gray-500">
                            {new Date(alt.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="text-xs text-gray-700 mt-2 font-medium leading-relaxed bg-white/70 p-2 border border-black/5 rounded">
                          {alt.notes || "No context provided by guard node."}
                        </p>

                        <button
                          onClick={() => setResolvingAlertId(alt.id)}
                          className="mt-3 w-full bg-slate-800 hover:bg-slate-700 text-white text-[11px] font-bold py-2 rounded-lg transition-colors cursor-pointer"
                        >
                          Address Alert
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Active list sidebar brief */}
              <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm space-y-4">
                <h3 className="font-bold text-gray-800 text-md flex items-center gap-2">
                  <Users className="w-5 h-5 text-emerald-500" />
                  Active Guard Stations
                </h3>

                <div className="space-y-3">
                  {guards.filter(g => g.status === "online").length === 0 ? (
                    <div className="text-slate-400 text-xs py-4 text-center">
                      No security guards currently broadcasting online.
                    </div>
                  ) : (
                    guards.filter(g => g.status === "online").map(g => (
                      <div key={g.uid} className="flex items-center justify-between border-b border-gray-50 pb-2.5 last:border-0 last:pb-0">
                        <div className="overflow-hidden">
                          <span className="font-bold text-xs text-gray-800 block truncate">{g.displayName}</span>
                          <span className="text-[10px] text-gray-500 font-medium block">Stationed: <strong className="text-slate-600">{g.siteName || "Unassigned"}</strong></span>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <span className="bg-emerald-50 text-emerald-700 text-[9px] font-bold px-1.5 py-0.5 border border-emerald-100 rounded-full block text-center">
                            ONLINE
                          </span>
                          <span className="text-[9px] text-gray-400 block font-mono mt-0.5">
                            Active {new Date(g.lastActive).toLocaleTimeString()}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Zimbabwe Onboarding Wizard Card */}
              <div className="bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950 text-white p-5 rounded-2xl border border-slate-800 shadow-lg relative overflow-hidden">
                <div className="absolute right-0 bottom-0 translate-x-4 translate-y-4 w-28 h-28 bg-emerald-500/10 rounded-full blur-2xl"></div>
                <div className="relative z-10 space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="bg-emerald-600/20 text-emerald-400 p-1.5 rounded-lg border border-emerald-500/30">
                      <Sparkles className="w-4 h-4 text-emerald-300" />
                    </div>
                    <div>
                      <span className="text-[10px] text-emerald-400 font-bold font-mono tracking-widest uppercase block">Regulatory Helper</span>
                      <h4 className="font-extrabold text-sm tracking-tight text-white">Zimbabwe Onboarding Wizard</h4>
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed font-semibold">
                    Our dynamic step-by-step wizard is customized for physical stations in Zimbabwe cities. Establishes circular geofences and snaps guardian sentinel profiles in minutes.
                  </p>
                  <button
                    onClick={() => setShowZimbabweOnboarding(true)}
                    className="w-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold py-2.5 px-4 rounded-xl shadow cursor-pointer transition-all duration-150 text-center block active:scale-[0.98]"
                  >
                    Launch Onboarding Wizard
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* 2. SATELLITE MAP RADAR DETAILED VIEW */}
        {activeSubTab === "map" && (
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-5">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-gray-800">Operational Satellite Watch</h2>
                <p className="text-gray-500 text-xs mt-0.5">Focus guard monitors, view circular geofenced zones, and zoom inside site centroids.</p>
              </div>

              {/* Dropdowns to pan inside the Map */}
              <div className="flex items-center gap-3 w-full md:w-auto">
                <select
                  value={selectedSiteId || ""}
                  onChange={(e) => {
                    setSelectedSiteId(e.target.value || null);
                    setSelectedGuardId(null);
                  }}
                  className="bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-700 rounded-xl px-3 py-2 cursor-pointer focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">-- Pinpoint Location Core --</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>

                <select
                  value={selectedGuardId || ""}
                  onChange={(e) => {
                    setSelectedGuardId(e.target.value || null);
                    setSelectedSiteId(null);
                  }}
                  className="bg-gray-50 border border-gray-200 text-xs font-semibold text-gray-700 rounded-xl px-3 py-2 cursor-pointer focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">-- Pan Active Guard Marker --</option>
                  {guards.filter(g => g.status === "online").map((g) => (
                    <option key={g.uid} value={g.uid}>{g.displayName}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Embedded leafet element */}
            <SafetyMap 
              sites={sites} 
              guards={guards} 
              alerts={alerts.filter((a) => a.status === "active")}
              selectedSiteId={selectedSiteId}
              selectedGuardId={selectedGuardId}
              heightClass="h-[520px]"
            />
          </div>
        )}

        {/* 3. GUARD NODE REGISTER VIEW */}
        {activeSubTab === "guards" && (
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-800">Guard Node Management</h2>
                <p className="text-xs text-gray-550 mt-0.5">Add or assign guard roster items, monitor connection loops, and delete profiles.</p>
              </div>

              <button
                onClick={() => setShowAddGuardModal(true)}
                className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4.5 py-2.5 rounded-xl cursor-pointer shadow transition-all duration-150 active:scale-95"
              >
                <UserPlus className="w-4 h-4" /> Register Node Profile
              </button>
            </div>

            {/* Guard management search filter bar */}
            <div className="relative">
              <Search className="w-4.5 h-4.5 text-gray-400 absolute left-4.5 top-3.5" />
              <input
                type="text"
                placeholder="Query Guard List: by name, registered email, assigned duty site..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-5 py-3 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500 bg-slate-50"
              />
            </div>

            {filteredGuards.length === 0 ? (
              <div className="text-center py-16 bg-slate-50 border-2 border-dashed border-gray-200 rounded-xl text-gray-500">
                No active guards registered in the Smart Guard node roster. Click "Register Node Profile" to boot.
              </div>
            ) : (
              <div className="overflow-x-auto border border-gray-150 rounded-xl">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead>
                    <tr className="border-b border-gray-150 bg-slate-50 text-gray-500 font-mono text-[11px] uppercase tracking-wider">
                      <th className="px-5 py-3 font-bold">Node Guardian</th>
                      <th className="px-5 py-3 font-bold">Account Registry</th>
                      <th className="px-5 py-3 font-bold">Roster Assignment</th>
                      <th className="px-5 py-3 font-bold">Verified Coords</th>
                      <th className="px-5 py-3 font-bold">Connection Link</th>
                      <th className="px-5 py-3 font-bold text-center">Decommission</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-sans text-gray-750">
                    {filteredGuards.map((g) => (
                      <tr key={g.uid} className="hover:bg-gray-50/50 transition-all">
                        <td className="px-5 py-4 font-bold text-gray-950 flex items-center gap-3">
                          <div className="w-8.5 h-8.5 bg-indigo-50 border border-indigo-100 rounded-lg flex items-center justify-center font-bold text-indigo-700 text-xs">
                            {g.displayName.substring(0, 2).toUpperCase()}
                          </div>
                          {g.displayName}
                        </td>
                        <td className="px-5 py-4 text-xs font-semibold text-gray-600">
                          <div>{g.email}</div>
                          <div className="text-[10px] text-gray-400 font-mono mt-0.5">{g.phoneNumber || "No telephone"}</div>
                        </td>
                        <td className="px-5 py-4 text-xs font-bold text-slate-700">
                          {g.siteName ? (
                            <span className="flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-emerald-400" /> {g.siteName}
                            </span>
                          ) : (
                            <span className="text-dashed text-gray-400 font-medium">Unassigned Pool</span>
                          )}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs text-gray-500">
                          {g.latitude !== undefined && g.longitude !== undefined ? (
                            <span>{g.latitude.toFixed(5)}, {g.longitude.toFixed(5)}</span>
                          ) : (
                            <span className="text-gray-400 font-sans">No GPS Signal</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            g.status === "online" 
                              ? "bg-emerald-50 text-emerald-700 border-emerald-100 animate-pulse" 
                              : "bg-slate-100 text-slate-500 border-slate-200"
                          }`}>
                            {g.status.toUpperCase()}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <button
                            onClick={() => handleDeleteGuard(g.uid)}
                            className="p-1 px-3 text-rose-600 hover:text-rose-800 hover:bg-rose-50 border border-transparent hover:border-rose-100 rounded-lg transition-all cursor-pointer inline-flex items-center gap-1 text-xs font-bold"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Wipe Node
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* 4. SITE GEOFENCE MANAGEMENT */}
        {activeSubTab === "sites" && (
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-gray-800">Security Stations (Geofence Circles)</h2>
                <p className="text-xs text-gray-500 mt-0.5">Deconstruct physical sites, overlay circular parameters in meters, and manage QR checkpoints.</p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setShowZimbabweOnboarding(true)}
                  className="flex items-center gap-2 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white text-xs font-bold px-4.5 py-2.5 rounded-xl shadow-md shadow-emerald-500/10 cursor-pointer transition-all duration-150 active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-emerald-100" /> Zimbabwe Onboarding Wizard
                </button>
                <button
                  onClick={() => setShowAddSiteModal(true)}
                  className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-4.5 py-2.5 rounded-xl cursor-pointer shadow transition-all duration-150 active:scale-95"
                >
                  <Plus className="w-4.5 h-4.5" /> Establish Guard Station
                </button>
              </div>
            </div>

            {sites.length === 0 ? (
              <div className="text-center py-16 bg-slate-50 border-2 border-dashed border-gray-200 rounded-xl text-gray-500">
                No physical stations are currently monitored. Click "Establish Guard Station" to set boundaries.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {sites.map((site) => (
                  <div key={site.id} className="bg-slate-50/50 rounded-xl border border-gray-200 p-5 space-y-4 hover:border-emerald-500/30 transition-all flex flex-col justify-between shadow-xs">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="bg-emerald-50 border border-emerald-100 p-2 text-emerald-600 rounded-lg">
                          <MapPin className="w-5 h-5" />
                        </div>
                        <span className="bg-indigo-50 border border-indigo-100 text-indigo-700 text-[10px] font-extrabold px-2.5 py-0.5 rounded-full font-mono">
                          RADIUS: {site.radius}m
                        </span>
                      </div>

                      <div>
                        <h4 className="font-extrabold text-gray-950 text-base leading-tight">{site.name}</h4>
                        <p className="text-xs text-gray-500 mt-1 leading-normal font-medium">{site.address}</p>
                      </div>

                      {/* Display coordinates briefs */}
                      <div className="bg-white px-2.5 py-2 border border-gray-150 rounded-lg font-mono text-[11px] text-gray-500 flex items-center justify-between">
                        <span>LAT: {site.latitude.toFixed(5)}</span>
                        <span className="border-r border-gray-150 h-3"></span>
                        <span>LNG: {site.longitude.toFixed(5)}</span>
                      </div>

                      {/* Display active checkpoints list */}
                      <div className="space-y-1.5">
                        <span className="text-[10px] font-bold text-gray-400 font-mono uppercase tracking-wider block">Station Checkpoints (Click to Generate QR)</span>
                        <div className="flex flex-wrap gap-1.5">
                          {site.checkpoints && site.checkpoints.map((cp, idx) => (
                            <button
                              key={idx}
                              onClick={() => {
                                setQrModalData({
                                  siteName: site.name,
                                  siteId: site.id,
                                  checkpoint: cp
                                });
                                setShowQRModal(true);
                              }}
                              className="bg-slate-100 hover:bg-indigo-50 border border-slate-300 hover:border-indigo-300 text-slate-800 px-2.5 py-1 rounded text-[10px] font-semibold flex items-center gap-1.5 transition-all duration-150 active:scale-95 cursor-pointer shadow-2xs"
                              title="Display physical QR code scanner asset"
                            >
                              <QrCode className="w-3.5 h-3.5 text-indigo-600" />
                              <span>{cp}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-gray-150 flex items-center justify-between">
                      <button
                        onClick={() => {
                          setSelectedSiteId(site.id);
                          setActiveSubTab("map");
                        }}
                        className="text-xs font-bold text-indigo-650 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        Center Satellite Watch
                      </button>

                      <button
                        onClick={() => handleDeleteSite(site.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors inline-flex cursor-pointer"
                        title="Delete Station"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 5. DETAILED ALERTS CENTER */}
        {activeSubTab === "alerts" && (
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-150 pb-5">
              <div>
                <h2 className="text-xl font-bold text-gray-800">Incident Alert Center</h2>
                <p className="text-xs text-gray-400 mt-0.5 font-mono font-bold uppercase tracking-wider">COMMAND CENTER INTERACTIVE DESK</p>
              </div>

              {/* Pill Switcher */}
              <div className="flex bg-slate-100 p-1 rounded-xl border border-slate-200/80 self-start md:self-center">
                <button
                  onClick={() => setAlertInnerTab("all")}
                  className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    alertInnerTab === "all"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 hover:text-slate-900"
                  }`}
                >
                  All Alerts ({alerts.length})
                </button>
                <button
                  onClick={() => setAlertInnerTab("sos")}
                  className={`px-4 py-2 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
                    alertInnerTab === "sos"
                      ? "bg-rose-600 text-white shadow-md shadow-rose-600/15"
                      : "text-rose-600 hover:bg-rose-50/50"
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5 animate-pulse" />
                  <span>SOS Emergency Log ({alerts.filter((a) => a.type === "sos").length})</span>
                </button>
              </div>
            </div>

            {/* TAB CONTENT: ALL ALERTS */}
            {alertInnerTab === "all" && (
              <div className="space-y-4">
                {alerts.length === 0 ? (
                  <div className="text-center py-16 bg-slate-50 border-2 border-dashed border-gray-200 rounded-xl text-gray-400">
                    No incident alerts generated on the network yet.
                  </div>
                ) : (
                  <div className="space-y-3.5">
                    {alerts.map((alt) => (
                      <div 
                        key={alt.id} 
                        className={`p-5 rounded-2xl border flex flex-col md:flex-row md:items-center justify-between gap-5 transition-all w-full ${
                          alt.status === "active" 
                            ? alt.type === "sos" 
                              ? "bg-rose-50/70 border-rose-200 shadow-sm animate-pulse-slow"
                              : "bg-amber-50/70 border-amber-200"
                            : "bg-slate-50/40 border-slate-200/60"
                        }`}
                      >
                        <div className="space-y-2 max-w-2xl">
                          <div className="flex items-center gap-3">
                            <span className={`px-2.5 py-0.5 rounded text-[9px] font-bold border tracking-wider uppercase ${
                              alt.type === "sos" 
                                ? "bg-rose-600 text-white border-rose-700 animate-pulse" 
                                : "bg-amber-450 text-white border-amber-500"
                            }`}>
                              {alt.type.replace("_", " ")}
                            </span>
                            <span className={`px-2 py-0.2 rounded text-[9px] font-bold border uppercase tracking-wider ${
                              alt.status === "active" ? "bg-red-100 text-red-805" : "bg-emerald-100 text-emerald-805"
                            }`}>
                              {alt.status.toUpperCase()}
                            </span>
                            <span className="text-[11px] font-mono text-gray-400 font-medium">
                              {new Date(alt.createdAt).toLocaleString()}
                            </span>
                          </div>

                          <div>
                            <h4 className="font-extrabold text-gray-950 text-sm">Node Operator: {alt.guardName}</h4>
                            <p className="text-xs text-gray-600 mt-1 leading-relaxed bg-white/60 p-2.5 rounded border border-black/5">
                              <strong>Note:</strong> {alt.notes || "No context message sent."}
                            </p>
                          </div>

                          {alt.status === "resolved" && (
                            <div className="text-xs text-slate-500 bg-slate-100 p-2 rounded-lg border border-slate-200">
                              <strong>Resolution Action:</strong> Checked and approved by <strong>{alt.resolvedBy}</strong> on {alt.resolvedAt ? new Date(alt.resolvedAt).toLocaleString() : ""}.
                            </div>
                          )}
                        </div>

                        <div className="flex-shrink-0 flex items-center gap-3">
                          {alt.latitude !== undefined && (
                            <button
                              onClick={() => {
                                setSelectedGuardId(alt.guardId);
                                setActiveSubTab("map");
                              }}
                              className="bg-white p-2 text-slate-650 hover:text-indigo-650 border border-slate-200 rounded-xl text-xs font-bold shadow-xs cursor-pointer hover:border-indigo-200 transition-colors"
                            >
                              Locate GPS
                            </button>
                          )}

                          {alt.status === "active" ? (
                            <button
                              onClick={() => setResolvingAlertId(alt.id)}
                              className="bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-xs font-bold shadow cursor-pointer transition-transform"
                            >
                              Resolve Alert
                            </button>
                          ) : (
                            <div className="flex items-center gap-1 text-emerald-600 font-bold text-xs bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-100">
                              <CheckCircle className="w-4 h-4" /> Resolved
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB CONTENT: SOS EMERGENCY LOG CHRONOLOGICAL FEED */}
            {alertInnerTab === "sos" && (
              <div className="space-y-6">
                <div className="bg-rose-500/10 border border-rose-200 p-4.5 rounded-2xl flex items-start gap-3">
                  <AlertTriangle className="w-5 h-5 text-rose-600 mt-0.5 animate-pulse flex-shrink-0" />
                  <div className="space-y-0.5">
                    <h4 className="text-xs font-extrabold text-rose-800 uppercase tracking-tight">SOS EMERGENCY REGISTER SHIFT LOG</h4>
                    <p className="text-[11px] text-rose-700 leading-relaxed font-semibold">
                      This log represents the high-priority, chronological audit trail of physical panic calls triggered by officers in the field. Every record includes precise geospatial telemetry, immediate site bounds status, and responding supervisor clearance profiles.
                    </p>
                  </div>
                </div>

                {alerts.filter((a) => a.type === "sos").length === 0 ? (
                  <div className="text-center py-20 bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl text-slate-400 space-y-2">
                    <ShieldAlert className="w-10 h-10 text-slate-300 mx-auto" />
                    <p className="text-sm font-semibold">No SOS Panic Alarms Triggered in System History.</p>
                    <p className="text-xs text-slate-400 max-w-xs mx-auto">
                      All dispatch lines are currently clear and no emergency alert cases have been registered.
                    </p>
                  </div>
                ) : (
                  <div className="relative border-l-2 border-slate-150 pl-5 ml-2.5 space-y-8">
                    {alerts
                      .filter((a) => a.type === "sos")
                      .map((alt) => (
                        <div key={alt.id} className="relative group">
                          
                          {/* Chronological Timeline circular bullet anchor */}
                          <div className={`absolute -left-[30px] top-1.5 w-4 h-4 rounded-full border-4 ${
                            alt.status === "active" 
                              ? "bg-rose-600 border-rose-200 animate-ping" 
                              : "bg-emerald-600 border-emerald-100"
                          }`} />
                          
                          <div className={`absolute -left-[30px] top-1.5 w-4 h-4 rounded-full border-4 ${
                            alt.status === "active" ? "bg-rose-600 border-rose-200" : "bg-emerald-600 border-emerald-100"
                          }`} />

                          {/* Custom Main Emergency Log Block */}
                          <div className={`rounded-2xl border p-5 space-y-4 hover:shadow-md transition-all duration-150 bg-white ${
                            alt.status === "active" ? "border-rose-200 shadow-sm" : "border-slate-150"
                          }`}>
                            
                            {/* Panel Header */}
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                              <div className="space-y-1">
                                <span className="text-[10px] bg-slate-100 border text-slate-600 font-mono font-bold px-2 py-0.5 rounded uppercase">
                                  ID: {alt.id}
                                </span>
                                <h3 className="font-extrabold text-sm text-slate-900 tracking-tight flex items-center gap-1.5 mt-1">
                                  <ShieldAlert className="w-4 h-4 text-rose-600" />
                                  <span>URGENT PANIC CALL TRIGGERED</span>
                                </h3>
                              </div>

                              <div className="flex items-center gap-2 text-xs">
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border tracking-wider uppercase ${
                                  alt.status === "active" 
                                    ? "bg-rose-100 text-rose-700 border-rose-200 animate-pulse" 
                                    : "bg-emerald-100 text-emerald-800 border-emerald-200"
                                }`}>
                                  {alt.status.toUpperCase()}
                                </span>
                                
                                <span className="text-slate-400 font-bold font-mono text-[10px]">
                                  •
                                </span>

                                <span className="text-slate-500 font-semibold font-mono text-[11px] flex items-center gap-1 bg-slate-50 border border-slate-150 px-2 py-0.5 rounded-lg">
                                  <Clock className="w-3.5 h-3.5" />
                                  <span>{new Date(alt.createdAt).toLocaleString()}</span>
                                </span>
                              </div>
                            </div>

                            {/* Two-Column Telemetry Detail: Location on Left, Responding Guard Profile on Right */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              
                              {/* GEOSPATIAL LOCATION DATA */}
                              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4.5 space-y-2.5">
                                <h4 className="text-[10px] font-extrabold text-slate-400 font-mono uppercase tracking-widest block border-b border-slate-150 pb-1">
                                  📍 INCIDENT LOCATION GPS
                                </h4>
                                
                                <div className="space-y-1.5 text-xs text-slate-700">
                                  <div className="flex items-center justify-between">
                                    <span className="font-medium text-slate-400">Security Sector:</span>
                                    <span className="font-bold text-slate-800">{alt.siteName || "General Area / Bound Exception"}</span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="font-medium text-slate-400">Latitude:</span>
                                    <span className="font-mono font-bold text-slate-800">{alt.latitude?.toFixed(6) || "Pending"}</span>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <span className="font-medium text-slate-400">Longitude:</span>
                                    <span className="font-mono font-bold text-slate-800">{alt.longitude?.toFixed(6) || "Pending"}</span>
                                  </div>
                                </div>

                                {alt.latitude !== undefined && (
                                  <button
                                    onClick={() => {
                                      setSelectedGuardId(alt.guardId);
                                      setActiveSubTab("map");
                                    }}
                                    className="w-full flex items-center justify-center gap-1 bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold px-3 py-2 rounded-lg transition shadow-3xs cursor-pointer"
                                  >
                                    <MapPin className="w-3.5 h-3.5" />
                                    <span>Focus Location Live Map</span>
                                  </button>
                                )}
                              </div>

                              {/* INVOLVED GUARD SENTINEL PROFILE */}
                              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4.5 space-y-2.5">
                                <h4 className="text-[10px] font-extrabold text-slate-400 font-mono uppercase tracking-widest block border-b border-slate-150 pb-1">
                                  👤 SOURCE GUARD PROFILE
                                </h4>

                                <div className="flex gap-3">
                                  <div className="w-10 h-10 rounded-full bg-slate-200 border border-slate-300 text-slate-700 font-black flex items-center justify-center text-xs uppercase flex-shrink-0 mt-0.5">
                                    {alt.guardName.substring(0, 2).toUpperCase()}
                                  </div>
                                  
                                  <div className="space-y-1 font-semibold text-xs text-slate-700 min-w-0 flex-1">
                                    <span className="block font-black text-slate-900 truncate uppercase tracking-tight">{alt.guardName}</span>
                                    <span className="block text-[10px] font-bold text-slate-400 font-mono truncate">ID: {alt.guardId}</span>
                                    <span className="inline-flex items-center gap-1 text-[9px] font-black uppercase text-rose-500 bg-rose-50 border border-rose-100 px-1.5 py-0.2 rounded mt-0.5">
                                      GUARD SENTINEL ON DUTY
                                    </span>
                                  </div>
                                </div>
                              </div>

                            </div>

                            {/* EMERGENCY INCIDENT REASON CONTENT */}
                            <div className="bg-red-50/50 border border-red-100/80 rounded-xl p-4 space-y-1">
                              <span className="text-[10px] font-black text-rose-800 font-mono uppercase tracking-wide block">Panic Alarm Reason Context</span>
                              <p className="text-xs text-rose-950 font-medium leading-relaxed italic block">
                                "{alt.notes || "SOS System Button Pressed. Emergency broadcast initiated. Node awaiting commander dispatch verification."}"
                              </p>
                            </div>

                            {/* HEADQUARTERS RESPONSE CLEARANCE PROFILES */}
                            {alt.status === "resolved" ? (
                              <div className="bg-emerald-50/45 border border-emerald-200 rounded-xl p-4.5 space-y-2 relative overflow-hidden">
                                <div className="absolute right-3 bottom-1.5 text-emerald-500/10 pointer-events-none">
                                  <CheckCircle className="w-20 h-20" />
                                </div>

                                <h4 className="text-[10px] font-extrabold text-emerald-800 font-mono uppercase tracking-wider block">
                                  ✓ CRITICAL DISPATCH CLEARANCE LOG
                                </h4>

                                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs text-slate-700">
                                  <div>
                                    <span className="font-semibold text-slate-400 block text-[10px] uppercase">Responding Headquarters Profile:</span>
                                    <span className="font-bold text-slate-800 block text-[12px]">{alt.resolvedBy || "Headquarters Chief Admin"}</span>
                                  </div>
                                  <div>
                                    <span className="font-semibold text-slate-400 block text-[10px] uppercase">Clearance Timestamp:</span>
                                    <span className="font-mono font-semibold text-emerald-700 block text-[11px]">{alt.resolvedAt ? new Date(alt.resolvedAt).toLocaleString() : "Approved"}</span>
                                  </div>
                                </div>

                                <div className="border-t border-emerald-100 pt-2.5 mt-2.5">
                                  <span className="font-semibold text-slate-400 block text-[10px] uppercase">Final Intervention Notes / supervisor Declaration:</span>
                                  <span className="text-slate-700 text-xs block font-semibold leading-relaxed mt-1">
                                    "{alt.notes || "Supervisor reviewed camera feed and verified node is fully secure"}"
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-4.5 bg-rose-50 border border-rose-200 rounded-xl">
                                <div className="space-y-0.5">
                                  <span className="text-[10px] font-extrabold text-rose-800 uppercase block">COMMAND ACTION OUTSTANDING</span>
                                  <p className="text-xs text-rose-700 font-semibold">Immediate tactical evaluation of the guards GPS signal is required. Connect to field communications.</p>
                                </div>

                                <button
                                  onClick={() => setResolvingAlertId(alt.id)}
                                  className="bg-rose-600 hover:bg-rose-700 text-white font-black text-xs px-4 py-2.5 rounded-xl shadow shadow-rose-600/15 cursor-pointer whitespace-nowrap active:scale-95 transition-all text-center"
                                >
                                  Take Action & Resolve SOS
                                </button>
                              </div>
                            )}

                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* 6. REPORTS VIEW */}
        {activeSubTab === "reports" && (
          <div className="bg-white p-6 rounded-2xl border border-gray-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-gray-800">Operational SaaS Audit Desk</h2>
                <p className="text-xs text-gray-500 mt-0.5">Print compliant registers, view aggregated checkins, verify qr metrics, and review safety statistics.</p>
              </div>

              <button
                onClick={() => window.print()}
                className="flex items-center gap-2 bg-slate-950 hover:bg-slate-800 text-white text-xs font-semibold px-4.5 py-2.5 rounded-xl cursor-pointer shadow transition-all duration-150 active:scale-95"
              >
                <Printer className="w-4 h-4" /> Print PDF Summary
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              
              <div className="border border-gray-200 p-5 rounded-xl bg-slate-50/50 space-y-3.5">
                <h4 className="font-extrabold text-[13px] text-gray-400 font-mono uppercase tracking-widest block border-b border-gray-150 pb-2">Patrol Verification Metrics</h4>
                <div className="grid grid-cols-3 gap-3.5 text-center">
                  <div className="bg-white p-3.5 rounded-xl border">
                    <span className="text-lg font-bold text-slate-800 block">{patrols.length}</span>
                    <span className="text-[9px] text-gray-400 font-mono block uppercase mt-0.5">Logs Count</span>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border">
                    <span className="text-lg font-bold text-emerald-600 block">
                      {patrols.filter(p => p.status === "completed").length}
                    </span>
                    <span className="text-[9px] text-gray-400 font-mono block uppercase mt-0.5">Pass Runs</span>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border">
                    <span className="text-lg font-bold text-indigo-650 block">
                      {patrols.filter(p => p.status === "started").length}
                    </span>
                    <span className="text-[9px] text-gray-400 font-mono block uppercase mt-0.5">InProgress</span>
                  </div>
                </div>
              </div>

              <div className="border border-gray-200 p-5 rounded-xl bg-slate-50/50 space-y-3.5">
                <h4 className="font-extrabold text-[13px] text-gray-400 font-mono uppercase tracking-widest block border-b border-gray-150 pb-2">HQ Security Resolution Audit</h4>
                <div className="grid grid-cols-3 gap-3.5 text-center">
                  <div className="bg-white p-3.5 rounded-xl border">
                    <span className="text-lg font-bold text-slate-850 block">{alerts.length}</span>
                    <span className="text-[9px] text-gray-400 font-mono block uppercase mt-0.5">Incidents</span>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border text-rose-600">
                    <span className="text-lg font-bold block">
                      {alerts.filter(a => a.status === "active").length}
                    </span>
                    <span className="text-[9px] text-gray-400 font-mono block uppercase mt-0.5">Unresolved</span>
                  </div>
                  <div className="bg-white p-3.5 rounded-xl border text-emerald-600">
                    <span className="text-lg font-bold block">
                      {alerts.filter(a => a.status === "resolved").length}
                    </span>
                    <span className="text-[9px] text-gray-400 font-mono block uppercase mt-0.5">Resolved</span>
                  </div>
                </div>
              </div>

            </div>

            {/* Compiled attendance register */}
            <div className="space-y-4">
              <span className="text-[11px] font-bold text-gray-400 font-mono uppercase tracking-widest block">System Chronology Registers</span>
              <div className="overflow-x-auto border border-gray-150 rounded-xl">
                <table className="w-full text-left text-sm whitespace-nowrap">
                  <thead>
                    <tr className="border-b border-gray-150 bg-slate-50 text-gray-500 font-mono text-[10px] uppercase tracking-wider">
                      <th className="px-5 py-3 font-bold">Node Guardian</th>
                      <th className="px-5 py-3 font-bold">Monitored Site</th>
                      <th className="px-5 py-3 font-bold">Verification timestamp</th>
                      <th className="px-5 py-3 font-bold">Log Record Payload</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-sans text-gray-750">
                    {checkins.map((chk) => (
                      <tr key={chk.id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-5 py-3 font-bold text-gray-950">{chk.guardName}</td>
                        <td className="px-5 py-3 text-slate-600">{chk.siteName}</td>
                        <td className="px-5 py-3 font-mono text-xs text-gray-500">{new Date(chk.checkInTime).toLocaleString()}</td>
                        <td className="px-5 py-3 text-xs italic text-gray-400">
                          Automatic checkin completed at geofence coordinate {chk.latitude.toFixed(5)}, {chk.longitude.toFixed(5)}. Verification status: {chk.status.toUpperCase()} SITE BOUNDS.
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

          </div>
        )}

      </main>

      {/* MODAL: ESTABLISH STATION */}
      {showAddSiteModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[10000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-250 w-full max-w-lg shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <MapPin className="text-emerald-400 w-5 h-5" />
                <h3 className="font-extrabold text-white text-md tracking-tight">Establish Guard Station</h3>
              </div>
              <button 
                onClick={() => setShowAddSiteModal(false)}
                className="text-slate-400 hover:text-white rounded p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddSite} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Station Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. London Eye Gateway"
                  value={newSiteName}
                  onChange={(e) => setNewSiteName(e.target.value)}
                  className="w-full px-3.5 py-2 border rounded-xl border-gray-250 font-medium text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Physical Address</label>
                <input
                  type="text"
                  placeholder="e.g. Waterloo, Riverside E, SE1"
                  value={newSiteAddress}
                  onChange={(e) => setNewSiteAddress(e.target.value)}
                  className="w-full px-3.5 py-2 border rounded-xl border-gray-250 font-medium text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Latitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={newSiteLat}
                    onChange={(e) => setNewSiteLat(e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl border-gray-250 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Longitude *</label>
                  <input
                    type="number"
                    step="any"
                    required
                    value={newSiteLng}
                    onChange={(e) => setNewSiteLng(e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl border-gray-250 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Radius (m) *</label>
                  <input
                    type="number"
                    required
                    value={newSiteRadius}
                    onChange={(e) => setNewSiteRadius(e.target.value)}
                    className="w-full px-3 py-2 border rounded-xl border-gray-250 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Station Checkpoints (Comma separated)</label>
                <textarea
                  rows={2}
                  value={newSiteCheckpoints}
                  onChange={(e) => setNewSiteCheckpoints(e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl border-gray-250 font-medium text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                  placeholder="e.g. Gate Alpha, Main Exit, East Fence, Substation"
                />
                <span className="text-[10px] text-gray-400 font-medium block">Separate each checkpoint with a comma. Used for guard scanning.</span>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3.5 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddSiteModal(false)}
                  className="px-4 py-2 border rounded-xl hover:bg-gray-100 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-slate-950 hover:bg-slate-900 text-white px-5 py-2 text-xs font-bold rounded-xl cursor-pointer shadow"
                >
                  Establish Station Circle
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: REGISTER NODE PROFILE */}
      {showAddGuardModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[10000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-255 w-full max-w-md shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2">
                <Users className="text-emerald-400 w-5 h-5" />
                <h3 className="font-extrabold text-white text-md tracking-tight">Register Guard Profile</h3>
              </div>
              <button 
                onClick={() => setShowAddGuardModal(false)}
                className="text-slate-400 hover:text-white rounded p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleAddGuard} className="p-6 space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Guard Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Officer Sanders"
                  value={newGuardName}
                  onChange={(e) => setNewGuardName(e.target.value)}
                  className="w-full px-3.5 py-2 border rounded-xl border-gray-255 font-medium text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Node Auth Email *</label>
                <input
                  type="email"
                  required
                  placeholder="gregory@smartguard.com"
                  value={newGuardEmail}
                  onChange={(e) => setNewGuardEmail(e.target.value)}
                  className="w-full px-3.5 py-2 border rounded-xl border-gray-255 font-medium text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Guard Telephone</label>
                <input
                  type="tel"
                  placeholder="+44 79XX XXXXXX"
                  value={newGuardPhone}
                  onChange={(e) => setNewGuardPhone(e.target.value)}
                  className="w-full px-3.5 py-2 border rounded-xl border-gray-255 font-medium text-sm focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-gray-500 uppercase font-mono block">Duty Station Assignment</label>
                <select
                  value={newGuardSiteId}
                  onChange={(e) => setNewGuardSiteId(e.target.value)}
                  className="w-full px-3.5 py-2 border rounded-xl border-gray-255 font-medium text-sm bg-white focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">-- Let Unassigned --</option>
                  {sites.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>

              <div className="pt-4 flex items-center justify-end gap-3.5 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddGuardModal(false)}
                  className="px-4 py-2 border rounded-xl hover:bg-gray-100 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-slate-950 hover:bg-slate-900 text-white px-5 py-2 text-xs font-bold rounded-xl cursor-pointer shadow"
                >
                  Register Guard
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADDRESS ACTIVE ALERT */}
      {resolvingAlertId && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs z-[10000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-gray-250 w-full max-w-sm shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2 text-rose-450 font-bold text-sm">
                <ShieldAlert className="w-5 h-5" />
                <h4>Address Incident Warning</h4>
              </div>
              <button 
                onClick={() => setResolvingAlertId(null)}
                className="text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleResolveAlert} className="p-6 space-y-4">
              <span className="text-xs text-slate-500 font-medium block leading-normal">
                Submit a verified supervisor dispatch report or resolution summary. This will clear the alert status in real-time.
              </span>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-500 uppercase font-mono block">HQ Actions &amp; Notes *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="e.g. Dispatch Team arrived. Main entrance lock verified and relocked. Officer declared safe."
                  value={resolveNotes}
                  onChange={(e) => setResolveNotes(e.target.value)}
                  className="w-full px-3 py-2 border rounded-xl text-sm font-medium focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-4 flex items-center justify-end gap-3.5 border-t">
                <button
                  type="button"
                  onClick={() => setResolvingAlertId(null)}
                  className="px-4 py-2 border rounded-xl text-xs font-bold hover:bg-gray-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="bg-rose-600 hover:bg-rose-700 text-white px-5 py-2 border rounded-xl text-xs font-bold shadow animate-pulse-slow"
                >
                  Approve and Clear Alert
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 5. QR CODE PREVIEW AND EXPORT MODAL */}
      {showQRModal && qrModalData && (
        <div id="qr-modal" className="fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full border border-gray-200 shadow-2xl overflow-hidden flex flex-col">
            
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-indigo-400" />
                <h3 className="font-extrabold text-sm tracking-tight uppercase">Checkpoint Placard</h3>
              </div>
              <button 
                onClick={() => {
                  setShowQRModal(false);
                  setQrModalData(null);
                }}
                className="text-gray-400 hover:text-white transition-colors cursor-pointer text-xs font-bold px-2.5 py-1 bg-slate-800 rounded-lg hover:bg-slate-700"
              >
                ✕ Close
              </button>
            </div>

            {/* Modal Body: Printable Placard Area */}
            <div className="p-6 space-y-4 flex-1">
              <span className="text-xs text-slate-500 font-medium block leading-normal">
                This verification card holds the physical identifier node for patrol tracking. Print this placard or save the digital code.
              </span>

              {/* Printable Area Card */}
              <div className="border-2 border-dashed border-gray-300 p-5 rounded-xl bg-slate-50 text-center space-y-4 shadow-sm relative overflow-hidden">
                <div className="absolute top-0 inset-x-0 h-1 bg-indigo-650"></div>
                
                {/* Header branding */}
                <div className="space-y-1">
                  <span className="text-[10px] font-extrabold text-indigo-650 tracking-widest uppercase font-mono block">★ SMARTGUARD VERIFICATION PLATFORM ★</span>
                  <h4 className="font-extrabold text-slate-900 text-sm tracking-tight">{qrModalData.siteName}</h4>
                  <p className="text-[11px] font-bold text-emerald-600 uppercase tracking-widest font-mono">
                    ✦ CHECKPOINT: {qrModalData.checkpoint} ✦
                  </p>
                </div>

                {/* QR Code Graphic Frame */}
                <div className="inline-block p-4.5 bg-white border border-slate-200 rounded-xl shadow-xs">
                  <img 
                    referrerPolicy="no-referrer"
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(`sg-chk::${qrModalData.siteId}::${qrModalData.checkpoint}`)}`} 
                    alt={`QR Code for checkpoint ${qrModalData.checkpoint}`}
                    className="w-48 h-48 mx-auto"
                  />
                </div>

                {/* Code Footnote */}
                <div className="space-y-1 pt-1">
                  <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider font-mono block">Node Spec Payload for Optical Scanner</span>
                  <div className="bg-slate-200/60 dark:bg-slate-200 px-3 py-1.5 rounded-lg text-[10px] text-slate-700 font-mono select-all break-all border border-slate-300">
                    sg-chk::{qrModalData.siteId}::{qrModalData.checkpoint}
                  </div>
                </div>
              </div>

              {/* Actions Grid */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(`sg-chk::${qrModalData.siteId}::${qrModalData.checkpoint}`);
                    setCopiedPayload(true);
                    setTimeout(() => setCopiedPayload(false), 2000);
                  }}
                  className="flex items-center justify-center gap-2 border border-slate-300 hover:bg-slate-50 text-slate-700 px-4 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 active:scale-95 cursor-pointer shadow-3xs"
                >
                  <Copy className="w-4 h-4 text-slate-500" />
                  <span>{copiedPayload ? "Copied!" : "Copy Payload"}</span>
                </button>

                <a
                  href={`https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(`sg-chk::${qrModalData.siteId}::${qrModalData.checkpoint}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 rounded-xl text-xs font-bold transition-all duration-150 active:scale-95 cursor-pointer shadow-md text-center"
                >
                  <Download className="w-4 h-4 text-indigo-200" />
                  <span>Get Hi-Res Asset</span>
                </a>
              </div>
            </div>

            {/* Note info */}
            <div className="bg-slate-100 px-6 py-3 border-t text-[10px] text-gray-500 font-medium">
              Guards can scan this station node either by viewing this screen digitally, printing this placard on paper, or entering the payload representation inside the camera fallback option.
            </div>

          </div>
        </div>
      )}

      {/* ZIMBABWE SITE ONBOARDING WIZARD */}
      <ZimbabweSiteOnboardingModal
        isOpen={showZimbabweOnboarding}
        onClose={() => setShowZimbabweOnboarding(false)}
        sites={sites}
        guards={guards}
        isLocalStorageMode={isLocalStorageMode}
        onOnboardComplete={() => {
          // Triggering a minor dashboard message can also be done but onSnapshot does everything live!
        }}
      />

    </div>
  );
};

// Simple Component Helpers
import { ShieldAlert as AlertIcon } from "lucide-react";
const SecurityAlertIcon: React.FC<{ count: number }> = ({ count }) => {
  if (count > 0) {
    return (
      <div className="bg-rose-500/10 p-2 rounded-xl text-rose-400 border border-rose-500/20 animate-pulse relative">
        <AlertTriangle className="w-6 h-6" />
        <span className="absolute -top-1 -right-1 h-2 w-2 rounded-full bg-rose-500 animate-ping"></span>
      </div>
    );
  }
  return (
    <div className="bg-indigo-500/10 p-2 rounded-xl text-indigo-400 border border-indigo-500/20">
      <CheckCircle className="w-6 h-6" />
    </div>
  );
};

const SubTabButton: React.FC<{ active: boolean; onClick: () => void; label: string; count?: number; icon: React.FC<any> }> = ({
  active,
  onClick,
  label,
  count,
  icon: Icon
}) => {
  return (
    <button
      onClick={onClick}
      className={`
        flex items-center gap-2 px-5 py-3 border-b-2 font-semibold tracking-tight text-xs whitespace-nowrap cursor-pointer transition-all duration-150
        ${active 
          ? "border-indigo-600 text-indigo-600 font-extrabold bg-indigo-50/20" 
          : "border-transparent text-gray-500 hover:text-gray-800 hover:border-gray-300"}
      `}
    >
      <Icon className={`w-4 h-4 ${active ? "text-indigo-600" : "text-gray-400"}`} />
      <span>{label}</span>
      {count !== undefined && count > 0 && (
        <span className="bg-rose-600 text-white text-[9px] font-bold px-1.7 py-0.2 rounded-full font-mono animate-bounce ml-0.5">
          {count}
        </span>
      )}
    </button>
  );
};
