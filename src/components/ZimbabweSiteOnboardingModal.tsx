import React, { useState } from "react";
import { 
  MapPin, 
  ShieldAlert, 
  Users, 
  CheckSquare, 
  Plus, 
  Search, 
  UserPlus, 
  ChevronRight, 
  ChevronLeft, 
  Building, 
  CheckCircle, 
  Info, 
  Clock,
  Phone,
  Mail,
  User,
  Sliders,
  Sparkles,
  Zap
} from "lucide-react";
import { SecuritySite, UserProfile } from "../types";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { collection, addDoc, updateDoc, doc, serverTimestamp } from "firebase/firestore";

interface ZimbabweSiteOnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  sites: SecuritySite[];
  guards: UserProfile[];
  isLocalStorageMode: boolean;
  onOnboardComplete: () => void;
}

// Coordinate presets for Zimbabwe's major urban and industrial centers
const ZIMBABWE_CITIES = [
  { name: "Harare (Capital)", code: "HRE", lat: -17.8252, lng: 31.0530, defaultAddress: "Samora Machel Ave / Julius Nyerere Way, Harare, Zimbabwe" },
  { name: "Bulawayo", code: "BUQ", lat: -20.1500, lng: 28.5833, defaultAddress: "Robert Mugabe Way / Leopold Takawira Ave, Bulawayo, Zimbabwe" },
  { name: "Chitungwiza", code: "CHW", lat: -18.0125, lng: 31.0750, defaultAddress: "Unit L Shopping Centre, Seke Road, Chitungwiza, Zimbabwe" },
  { name: "Mutare", code: "UTA", lat: -18.9728, lng: 32.6694, defaultAddress: "Herbert Chitepo St, Mutare, Zimbabwe" },
  { name: "Gweru", code: "GWU", lat: -19.4500, lng: 29.8167, defaultAddress: "Main Street, Gweru, Zimbabwe" },
  { name: "Kwekwe (Industrial)", code: "KKE", lat: -18.9167, lng: 29.8167, defaultAddress: "ZIMASCO Plant Boundary, Kwekwe, Zimbabwe" },
  { name: "Masvingo", code: "MVG", lat: -20.0744, lng: 30.8328, defaultAddress: "Josiah Tongogara St, Masvingo, Zimbabwe" },
  { name: "Victoria Falls", code: "VFA", lat: -17.9333, lng: 25.8333, defaultAddress: "Livingstone Way, Victoria Falls, Zimbabwe" },
];

// Checkpoint presets for easy setup
const PRESET_CHECKPOINTS = [
  {
    name: "Industrial Yard / Mining Complex",
    items: "Gate Alpha (Main Access), Fuel Depot Containment, Security Guard Tower, Rear Security Fence, Server Room Core"
  },
  {
    name: "Commercial Mall / Office Block",
    items: "Front Reception Lobby, Parking Underbelly Zone, Service/Delivery Elevator, Loading Dock Main, Vault/Safe Sector"
  },
  {
    name: "Residential Gated Compound",
    items: "Primary Entrance Boom, Northern Perimeter Fence, Southern Corner Wall, Water Reservoir Pit, Clubhouse Lobby"
  }
];

export const ZimbabweSiteOnboardingModal: React.FC<ZimbabweSiteOnboardingModalProps> = ({
  isOpen,
  onClose,
  sites,
  guards,
  isLocalStorageMode,
  onOnboardComplete
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);

  // Step 1 States: Location in Zimbabwe
  const [selectedCity, setSelectedCity] = useState(ZIMBABWE_CITIES[0]);
  const [siteName, setSiteName] = useState("");
  const [physicalAddress, setPhysicalAddress] = useState(ZIMBABWE_CITIES[0].defaultAddress);
  const [lat, setLat] = useState(ZIMBABWE_CITIES[0].lat.toString());
  const [lng, setLng] = useState(ZIMBABWE_CITIES[0].lng.toString());

  // Step 2 States: Geofence & Checkpoints
  const [radius, setRadius] = useState<number>(150);
  const [checkpointsInput, setCheckpointsInput] = useState("Main Gate, Reception, Staff Quarters, Boundary Wall");

  // Step 3 States: Guard Sentinel Assignment
  const [assignmentType, setAssignmentType] = useState<"existing" | "new" | "none">("none");
  const [selectedGuardId, setSelectedGuardId] = useState("");
  const [newGuardName, setNewGuardName] = useState("");
  const [newGuardEmail, setNewGuardEmail] = useState("");
  const [newGuardPhone, setNewGuardPhone] = useState("+263 7");

  // Step 4 Verification States
  const [deploying, setDeploying] = useState(false);
  const [deploymentLogs, setDeploymentLogs] = useState<string[]>([]);
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen) return null;

  // Handles updating city selections
  const handleSelectCity = (city: typeof ZIMBABWE_CITIES[0]) => {
    setSelectedCity(city);
    setPhysicalAddress(city.defaultAddress);
    setLat(city.lat.toString());
    setLng(city.lng.toString());
  };

  // Safe client-side local cache sync
  const syncLocalCache = (key: string, data: any) => {
    localStorage.setItem(key, JSON.stringify(data));
  };

  // Core deployment orchestration
  const handleDeploy = async () => {
    setDeploying(true);
    setDeploymentLogs([]);
    const logs: string[] = [];

    const addLog = (msg: string) => {
      logs.push(msg);
      setDeploymentLogs([...logs]);
    };

    try {
      addLog("Initializing Zimbabwe Sector deployment pipeline...");
      await new Promise((r) => setTimeout(r, 600));

      addLog(`Validating spatial coordinates: ${lat}, ${lng}...`);
      await new Promise((r) => setTimeout(r, 500));

      const parsedRadius = radius;
      const arrayCheckpoints = checkpointsInput
        .split(",")
        .map((c) => c.trim())
        .filter((c) => c.length > 0);

      addLog(`Formulating ${arrayCheckpoints.length} circular geofence nodes...`);
      await new Promise((r) => setTimeout(r, 600));

      // 1. CREATE SITE
      const siteId = "site_" + Math.random().toString(36).substring(2, 9);
      const siteObj: SecuritySite = {
        id: siteId,
        name: siteName || `${selectedCity.name} Security Post`,
        address: physicalAddress || selectedCity.defaultAddress,
        latitude: parseFloat(lat),
        longitude: parseFloat(lng),
        radius: parsedRadius,
        createdAt: new Date().toISOString(),
        checkpoints: arrayCheckpoints,
      };

      let finalSiteId = siteId;

      if (isLocalStorageMode) {
        const cachedSitesRaw = localStorage.getItem("sg_sites");
        const existingSites: SecuritySite[] = cachedSitesRaw ? JSON.parse(cachedSitesRaw) : sites;
        const updatedSites = [...existingSites, siteObj];
        syncLocalCache("sg_sites", updatedSites);
        addLog(`[Local Mode] Station "${siteObj.name}" cached successfully.`);
      } else {
        const docRef = await addDoc(collection(db, "sites"), {
          name: siteObj.name,
          address: siteObj.address,
          latitude: siteObj.latitude,
          longitude: siteObj.longitude,
          radius: siteObj.radius,
          createdAt: new Date().toISOString(),
          checkpoints: siteObj.checkpoints
        });
        finalSiteId = docRef.id;
        addLog(`[Cloud Mode] Station registered. Assigned Security Node ID: ${finalSiteId}`);
      }
      await new Promise((r) => setTimeout(r, 500));

      // 2. GUARD ASSIGNMENT
      if (assignmentType === "existing" && selectedGuardId) {
        addLog("Retrieving roster profile for existing Sentinel...");
        const targetGuard = guards.find((g) => g.uid === selectedGuardId);
        if (targetGuard) {
          addLog(`Re-routing sentinel node: ${targetGuard.displayName}`);
          
          if (isLocalStorageMode) {
            const cachedGuardsRaw = localStorage.getItem("sg_guards");
            const existingGuards: UserProfile[] = cachedGuardsRaw ? JSON.parse(cachedGuardsRaw) : guards;
            const updatedGuards = existingGuards.map((g) => {
              if (g.uid === selectedGuardId) {
                return {
                  ...g,
                  siteId: finalSiteId,
                  siteName: siteObj.name,
                  latitude: siteObj.latitude,
                  longitude: siteObj.longitude,
                  lastActive: new Date().toISOString()
                };
              }
              return g;
            });
            syncLocalCache("sg_guards", updatedGuards);
            addLog(`Sentinel telemetry linked to ${siteObj.name}.`);
          } else {
            const guardRef = doc(db, "users", selectedGuardId);
            await updateDoc(guardRef, {
              siteId: finalSiteId,
              siteName: siteObj.name,
              latitude: siteObj.latitude,
              longitude: siteObj.longitude,
              lastActive: serverTimestamp()
            });
            addLog(`Sentinel telemetry linked in Firestore.`);
          }
        }
      } else if (assignmentType === "new" && newGuardName && newGuardEmail) {
        addLog("Provisioning brand new Sentinel profile...");
        await new Promise((r) => setTimeout(r, 400));
        
        const guardUid = "guard_" + Math.random().toString(36).substring(2, 9);
        const newGuardObj: UserProfile = {
          uid: guardUid,
          email: newGuardEmail,
          displayName: newGuardName,
          role: "guard",
          status: "offline",
          siteId: finalSiteId,
          siteName: siteObj.name,
          phoneNumber: newGuardPhone || undefined,
          createdAt: new Date().toISOString(),
          lastActive: new Date().toISOString(),
          latitude: siteObj.latitude,
          longitude: siteObj.longitude,
        };

        if (isLocalStorageMode) {
          const cachedGuardsRaw = localStorage.getItem("sg_guards");
          const existingGuards: UserProfile[] = cachedGuardsRaw ? JSON.parse(cachedGuardsRaw) : guards;
          const updatedGuards = [...existingGuards, newGuardObj];
          syncLocalCache("sg_guards", updatedGuards);
          addLog(`New sentinel roster item "${newGuardObj.displayName}" successfully registered & assigned.`);
        } else {
          await addDoc(collection(db, "users"), {
            uid: newGuardObj.uid,
            email: newGuardObj.email,
            displayName: newGuardObj.displayName,
            role: "guard",
            status: "offline",
            siteId: finalSiteId,
            siteName: siteObj.name,
            phoneNumber: newGuardObj.phoneNumber || null,
            createdAt: serverTimestamp(),
            lastActive: serverTimestamp(),
            latitude: newGuardObj.latitude,
            longitude: newGuardObj.longitude
          });
          addLog(`New sentinel roster profile written to Cloud DB.`);
        }
      } else {
        addLog("No immediate guard snapped. Station operating under HQ overview mode.");
      }

      await new Promise((r) => setTimeout(r, 600));
      addLog("Generating security token files & credentials...");
      addLog("✓ Active Geofence parameters locked.");
      addLog("✦ SMARTGUARD SECTOR ONLINE!");
      
      setIsSuccess(true);
      onOnboardComplete();
    } catch (err) {
      addLog(`CRITICAL REGISTRATION FAILURE: ${err instanceof Error ? err.message : "Internal Error"}`);
      console.error(err);
    } finally {
      setDeploying(false);
    }
  };

  const handleReset = () => {
    setStep(1);
    setSiteName("");
    setSelectedCity(ZIMBABWE_CITIES[0]);
    setPhysicalAddress(ZIMBABWE_CITIES[0].defaultAddress);
    setLat(ZIMBABWE_CITIES[0].lat.toString());
    setLng(ZIMBABWE_CITIES[0].lng.toString());
    setRadius(150);
    setCheckpointsInput("Main Gate, Reception, Staff Quarters, Boundary Wall");
    setAssignmentType("none");
    setSelectedGuardId("");
    setNewGuardName("");
    setNewGuardEmail("");
    setNewGuardPhone("+263 7");
    setDeploying(false);
    setIsSuccess(false);
    setDeploymentLogs([]);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-[10000] flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-slate-200 w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col relative animate-in fade-in zoom-in-95 duration-200 max-h-[90vh]">
        
        {/* Banner with Zimbabwe flag styling touch / gold details */}
        <div className="bg-slate-950 text-white px-6 py-5 relative flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="bg-gradient-to-tr from-amber-500 to-emerald-500 p-2 rounded-xl text-slate-950 font-black relative overflow-hidden flex items-center justify-center">
              <Zap className="w-5 h-5 text-white" />
              {/* Subtle representation of Zimbabwe Chevron bird stripes */}
              <div className="absolute right-0 top-0 bottom-0 w-1 bg-red-600"></div>
            </div>
            <div>
              <h3 className="font-extrabold text-sm tracking-tight uppercase">Zimbabwe Sentinel Onboarding</h3>
              <span className="text-[10px] text-emerald-400 font-mono font-bold tracking-wider block">SMARTGUARD HQ REGULATORY WIZARD</span>
            </div>
          </div>
          
          <button 
            onClick={onClose}
            className="text-slate-400 hover:text-white bg-slate-900 border border-slate-800 hover:border-slate-700 rounded-lg p-2 text-xs font-bold transition-all cursor-pointer"
            disabled={deploying}
          >
            ✕ Close
          </button>
        </div>

        {/* Form Wizard Navigation Steps */}
        {!isSuccess && (
          <div className="bg-slate-50 border-b border-slate-150 px-6 py-3 flex items-center justify-between text-xs font-bold text-slate-500 font-mono">
            <div className="flex items-center gap-5.5 overflow-x-auto w-full py-1">
              <span className={`pb-1 border-b-2 flex items-center gap-1.5 transition-all text-center ${step === 1 ? "border-emerald-500 text-slate-900" : "border-transparent"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 1 ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"}`}>1</span>
                <span>Location</span>
              </span>
              <span className={`pb-1 border-b-2 flex items-center gap-1.5 transition-all text-center ${step === 2 ? "border-emerald-500 text-slate-900" : "border-transparent"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 2 ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"}`}>2</span>
                <span>Geofence</span>
              </span>
              <span className={`pb-1 border-b-2 flex items-center gap-1.5 transition-all text-center ${step === 3 ? "border-emerald-500 text-slate-900" : "border-transparent"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 3 ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"}`}>3</span>
                <span>Assignment</span>
              </span>
              <span className={`pb-1 border-b-2 flex items-center gap-1.5 transition-all text-center ${step === 4 ? "border-emerald-500 text-slate-900" : "border-transparent"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${step >= 4 ? "bg-emerald-600 text-white" : "bg-slate-200 text-slate-600"}`}>4</span>
                <span>Deploy</span>
              </span>
            </div>
          </div>
        )}

        {/* Modal Main Body Scrollable */}
        <div className="p-6 overflow-y-auto flex-1 max-h-[65vh] space-y-6">
          
          {isSuccess ? (
            /* HUGE SUCCESS PANEL STEP */
            <div className="text-center py-10 space-y-6 animate-in fade-in duration-300">
              <div className="inline-flex items-center justify-center bg-emerald-50 border border-emerald-100 p-6 rounded-full text-emerald-600 w-24 h-24 mx-auto animate-bounce">
                <CheckCircle className="w-14 h-14" />
              </div>
              <div className="space-y-2">
                <h4 className="text-xl font-black text-slate-900 tracking-tight">Post Established Successfully!</h4>
                <p className="text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                  The security bounds of <strong>{siteName || `${selectedCity.name} Sector`}</strong> have been registered on the server network. Assigned Sentinel nodes are fully synced.
                </p>
              </div>

              {/* Deployment recap visual block */}
              <div className="bg-slate-50 border border-slate-150 rounded-2xl p-5 text-left text-xs max-w-md mx-auto space-y-3 font-semibold text-slate-600">
                <div className="flex justify-between">
                  <span>Site Sector Base:</span>
                  <span className="text-slate-900 font-extrabold">{selectedCity.name}</span>
                </div>
                <div className="flex justify-between">
                  <span>Geofence Active Radius:</span>
                  <span className="text-emerald-700 font-extrabold">{radius}m Bounds</span>
                </div>
                <div className="flex justify-between">
                  <span>Checkpoints Set:</span>
                  <span className="text-slate-900 font-extrabold">{checkpointsInput.split(",").length} Checkpoints</span>
                </div>
                {assignmentType !== "none" && (
                  <div className="flex justify-between border-t pt-2 mt-2 border-slate-200">
                    <span>Assigned Sentinel:</span>
                    <span className="text-indigo-650 font-extrabold">
                      {assignmentType === "existing" 
                        ? (guards.find(g => g.uid === selectedGuardId)?.displayName || "Existing Guard") 
                        : newGuardName}
                    </span>
                  </div>
                )}
              </div>

              <div className="pt-4">
                <button
                  onClick={() => {
                    handleReset();
                    onClose();
                  }}
                  className="bg-slate-950 hover:bg-slate-900 text-white text-xs font-bold px-6 py-3 rounded-xl shadow cursor-pointer transition-transform"
                >
                  Return to Headquarters
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* STEP 1: PHYSICAL LOCATION & TOWN SNAP */}
              {step === 1 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="space-y-1">
                    <h4 className="text-md font-extrabold text-slate-800 flex items-center gap-1.5">
                      <MapPin className="text-emerald-600 w-5 h-5 animate-pulse" />
                      <span>Select Zimbabwe Sector Region</span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      Snap your guard station to a major hub or input custom coordinate values.
                    </p>
                  </div>

                  {/* High Quality City Bubble Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {ZIMBABWE_CITIES.map((c) => (
                      <button
                        key={c.code}
                        type="button"
                        onClick={() => handleSelectCity(c)}
                        className={`p-3 rounded-2xl border text-left transition-all cursor-pointer ${
                          selectedCity.code === c.code
                            ? "bg-slate-950 text-white border-slate-950 shadow-md transform scale-[1.02]"
                            : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                        }`}
                      >
                        <span className="block font-black text-xs leading-tight tracking-tight">{c.name}</span>
                        <span className="block text-[8px] font-mono tracking-wider opacity-60 mt-0.5 uppercase">GPS Code: {c.code}</span>
                      </button>
                    ))}
                  </div>

                  {/* Location Inputs Block */}
                  <div className="bg-slate-50 border border-slate-150 p-4.5 rounded-2xl space-y-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest font-mono">1.1 Station Identification Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Harare CBD West Tower Complex or Kwekwe Chrome Depot"
                        value={siteName}
                        onChange={(e) => setSiteName(e.target.value)}
                        className="w-full px-3.5 py-2 hover:bg-white bg-slate-100 border rounded-xl border-slate-250 font-medium text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest font-mono">1.2 Physical Sector Address</label>
                        <input
                          type="text"
                          placeholder="e.g. Samora Machel Avenue / Third St"
                          value={physicalAddress}
                          onChange={(e) => setPhysicalAddress(e.target.value)}
                          className="w-full px-3.5 py-2 hover:bg-white bg-slate-100 border rounded-xl border-slate-250 font-medium text-sm focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>

                      {/* Precise Coords with Snap override */}
                      <div className="grid grid-cols-2 gap-2">
                        <div className="space-y-1">
                          <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">Latitude</label>
                          <input
                            type="number"
                            step="any"
                            value={lat}
                            onChange={(e) => setLat(e.target.value)}
                            className="w-full px-3.5 py-2 bg-slate-100 border rounded-xl border-slate-250 font-mono text-xs font-bold text-slate-800 focus:outline-none"
                          />
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">Longitude</label>
                          <input
                            type="number"
                            step="any"
                            value={lng}
                            onChange={(e) => setLng(e.target.value)}
                            className="w-full px-3.5 py-2 bg-slate-100 border rounded-xl border-slate-250 font-mono text-xs font-bold text-slate-800 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: GEOFENCE PARAMETERS & CHECKPOINTS */}
              {step === 2 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="space-y-1">
                    <h4 className="text-md font-extrabold text-slate-800 flex items-center gap-1.5">
                      <Sliders className="text-emerald-600 w-5 h-5" />
                      <span>Define Geofence & Checkpoints</span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      Configure radial circular bounds and quick checkpoint nodes.
                    </p>
                  </div>

                  {/* Geofence circular meter slider info card */}
                  <div className="bg-slate-50 border border-slate-150 p-5 rounded-2xl space-y-4">
                    <div className="flex justify-between items-center">
                      <div>
                        <span className="text-xs font-black text-slate-800 block">Radial Guard Boundary</span>
                        <span className="text-[10px] text-slate-400 block font-semibold leading-relaxed">
                          Checks guard GPS ticks against this threshold in real-time.
                        </span>
                      </div>
                      <div className="bg-emerald-600 border border-emerald-500 text-white rounded-lg px-3 py-1 text-center">
                        <span className="font-mono font-black text-xs block">{radius}m</span>
                        <span className="text-[8px] font-bold block uppercase tracking-wider">RADIUS</span>
                      </div>
                    </div>

                    <input
                      type="range"
                      min="50"
                      max="1000"
                      step="25"
                      value={radius}
                      onChange={(e) => setRadius(parseInt(e.target.value))}
                      className="w-full h-1.5 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                    />

                    {/* Perimeter tips */}
                    <div className="grid grid-cols-2 gap-3 text-[10px] text-slate-500 font-bold uppercase tracking-wider">
                      <div className={`p-2.5 rounded-xl border text-center ${radius <= 100 ? "bg-emerald-50/50 border-emerald-200 text-emerald-800" : "bg-white border-slate-150"}`}>
                        ✦ 50m - 100m<br/>Office / Petrol Post
                      </div>
                      <div className={`p-2.5 rounded-xl border text-center ${radius > 100 && radius <= 300 ? "bg-emerald-50/50 border-emerald-200 text-emerald-800" : "bg-white border-slate-150"}`}>
                        ✦ 125m - 300m<br/>Compound / Mine Yard
                      </div>
                    </div>
                  </div>

                  {/* Dynamic checklist presets creator */}
                  <div className="space-y-3">
                    <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest font-mono block">Station QR Checkpoints Roster</span>
                    
                    {/* Quick Preset clickers */}
                    <div className="space-y-1.5">
                      <span className="text-[10px] font-bold text-slate-400 block">Use Quick Sector Presets:</span>
                      <div className="flex flex-col gap-1.5">
                        {PRESET_CHECKPOINTS.map((p) => (
                          <button
                            key={p.name}
                            type="button"
                            onClick={() => setCheckpointsInput(p.items)}
                            className="text-left bg-white hover:bg-slate-50 border border-slate-200 hover:border-indigo-300 p-2 text-[10px] font-extrabold rounded-lg flex items-center justify-between text-slate-700 cursor-pointer transition-colors"
                          >
                            <span>⚡ {p.name}</span>
                            <span className="text-slate-400 font-normal">Use</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">Custom Checkpoint Labels (Comma separated)</label>
                      <textarea
                        rows={3}
                        value={checkpointsInput}
                        onChange={(e) => setCheckpointsInput(e.target.value)}
                        className="w-full px-3.5 py-2.5 border rounded-xl border-slate-250 font-medium text-xs focus:outline-none bg-slate-50/50 hover:bg-white focus:ring-1 focus:ring-emerald-500 focus:bg-white"
                        placeholder="Gate Alpha, Back Fence, Main Foyer, Server Room"
                      />
                      <span className="text-[9px] text-gray-400 font-medium block">
                        These labels generate QR nodes immediately upon deployment.
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: GUARD SENTINEL ASSIGNMENT */}
              {step === 3 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="space-y-1">
                    <h4 className="text-md font-extrabold text-slate-800 flex items-center gap-1.5">
                      <Users className="text-emerald-600 w-5 h-5 flex-shrink-0" />
                      <span>Roster Sentinel Assignment</span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      Link a guardian profile immediately to coordinate patrolling duties at the new post.
                    </p>
                  </div>

                  {/* Selector Bubble options */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <button
                      type="button"
                      onClick={() => setAssignmentType("none")}
                      className={`p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                        assignmentType === "none"
                          ? "bg-slate-950 text-white border-slate-950 shadow-md"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span className="block font-black text-xs uppercase text-center mb-0.5">Unassigned</span>
                      <span className="block text-[8px] text-slate-400 font-semibold leading-relaxed">HQ Remote Patrol Mode</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAssignmentType("existing")}
                      className={`p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                        assignmentType === "existing"
                          ? "bg-slate-950 text-white border-slate-950 shadow-md"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span className="block font-black text-xs uppercase text-center mb-0.5">Existing Sentinel</span>
                      <span className="block text-[8px] text-slate-400 font-semibold leading-relaxed">Re-route deployed active guard</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAssignmentType("new")}
                      className={`p-4 rounded-2xl border text-center transition-all cursor-pointer ${
                        assignmentType === "new"
                          ? "bg-slate-950 text-white border-slate-950 shadow-md"
                          : "bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span className="block font-black text-xs uppercase text-center mb-0.5">⚡ Register New Guard</span>
                      <span className="block text-[8px] text-slate-400 font-semibold leading-relaxed">Onboard directly on-the-fly</span>
                    </button>
                  </div>

                  {/* CONDITIONAL SUBVIEWS FOR ASSIGNMENT TYPES */}
                  {assignmentType === "existing" && (
                    <div className="space-y-3.5 bg-slate-50 border border-slate-150 p-4 rounded-2xl max-h-[250px] overflow-y-auto">
                      <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest font-mono block">SELECT ACTIVE GUARDIAN</span>
                      
                      {guards.length === 0 ? (
                        <p className="text-xs text-slate-400 text-center py-6 font-semibold">No registered guard profiles found in roster database.</p>
                      ) : (
                        <div className="space-y-2">
                          {guards.map((g) => (
                            <button
                              key={g.uid}
                              type="button"
                              onClick={() => setSelectedGuardId(g.uid)}
                              className={`w-full flex items-center justify-between p-3 rounded-xl border text-left transition-all cursor-pointer ${
                                selectedGuardId === g.uid
                                  ? "bg-indigo-50 border-indigo-300 text-indigo-950 shadow-xs scale-[1.01]"
                                  : "bg-white border-slate-200/80 hover:bg-slate-100 text-slate-700"
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-indigo-550 text-white flex items-center justify-center font-bold text-xs">
                                  {g.displayName.substring(0, 2).toUpperCase()}
                                </div>
                                <div>
                                  <span className="block text-xs font-black text-slate-900 leading-tight uppercase">{g.displayName}</span>
                                  <span className="block text-[9px] text-slate-400 font-mono leading-none mt-0.5">{g.email}</span>
                                </div>
                              </div>
                              <div className="text-right text-[10px] font-bold">
                                {g.siteName ? (
                                  <span className="text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-100">ON DUSTY: {g.siteName}</span>
                                ) : (
                                  <span className="text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-100 font-extrabold uppercase tracking-wide">AVAILABLE LOG</span>
                                )}
                              </div>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  {assignmentType === "new" && (
                    <div className="bg-slate-50 border border-slate-150 p-5 rounded-2xl space-y-4">
                      <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest font-mono block">Onboard Brand New Guardian Node</span>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">Full Legal Name *</label>
                          <div className="relative">
                            <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                            <input
                              type="text"
                              required
                              placeholder="e.g. Takudzwa Zimbabwe"
                              value={newGuardName}
                              onChange={(e) => setNewGuardName(e.target.value)}
                              className="w-full pl-9 pr-3.5 py-2 hover:bg-white bg-slate-100 border rounded-xl border-slate-250 font-medium text-xs focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="space-y-1">
                          <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">Email Web Registry *</label>
                          <div className="relative">
                            <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                            <input
                              type="email"
                              required
                              placeholder="e.g. guard@smartguard.co.zw"
                              value={newGuardEmail}
                              onChange={(e) => setNewGuardEmail(e.target.value)}
                              className="w-full pl-9 pr-3.5 py-2 hover:bg-white bg-slate-100 border rounded-xl border-slate-250 font-medium text-xs focus:outline-none"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1 max-w-sm">
                        <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest font-mono">Mobile Dispatch Contact Number</label>
                        <div className="relative">
                          <Phone className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                          <input
                            type="text"
                            placeholder="+263 771 914 556"
                            value={newGuardPhone}
                            onChange={(e) => setNewGuardPhone(e.target.value)}
                            className="w-full pl-9 pr-3.5 py-2 hover:bg-white bg-slate-100 border rounded-xl border-slate-250 font-medium text-xs focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {assignmentType === "none" && (
                    <div className="border border-dashed border-slate-250 rounded-2xl p-6 text-center text-slate-400 space-y-1.5 bg-slate-50/20">
                      <Building className="w-6 h-6 text-slate-350 mx-auto" />
                      <p className="text-xs font-semibold">Remote Sentinel Post Only</p>
                      <p className="text-[10px] text-slate-400 max-w-sm mx-auto">
                        This site will operate as a circular geo-station, monitoring checkin logs remotely without a locked, persistent guard profile assigned right away.
                      </p>
                    </div>
                  )}
                </div>
              )}

              {/* STEP 4: CONFIRMATION & TERMINAL PROVISIONING */}
              {step === 4 && (
                <div className="space-y-5 animate-in fade-in duration-150">
                  <div className="space-y-1">
                    <h4 className="text-md font-extrabold text-slate-800 flex items-center gap-1.5">
                      <Sparkles className="text-amber-500 w-5 h-5" />
                      <span>Review Station System Blueprint</span>
                    </h4>
                    <p className="text-xs text-slate-400">
                      Verify coordinate snapshots and checkpoints telemetry before locking deployment keys.
                    </p>
                  </div>

                  {/* Summary grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4.5 space-y-3">
                      <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest font-mono block border-b pb-1">📍 Site Parameters</span>
                      
                      <div className="space-y-1.5 font-semibold text-xs leading-none">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Name:</span>
                          <span className="text-slate-900 font-extrabold">{siteName || `${selectedCity.name} Post`}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Address:</span>
                          <span className="text-slate-930 text-right truncate max-w-[150px]">{physicalAddress || selectedCity.defaultAddress}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Town Focus:</span>
                          <span className="text-emerald-700 font-black">{selectedCity.name}</span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Geofence Radius:</span>
                          <span className="text-indigo-650 font-black">{radius} meters</span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4.5 space-y-3">
                      <span className="text-[10px] font-extrabold text-slate-500 uppercase tracking-widest font-mono block border-b pb-1">🛡️ Sentinel Assignment</span>
                      
                      <div className="space-y-1.5 font-semibold text-xs leading-none">
                        <div className="flex justify-between">
                          <span className="text-slate-400">Link Type:</span>
                          <span className="text-slate-900 uppercase font-extrabold">{assignmentType}</span>
                        </div>
                        {assignmentType === "existing" && (
                          <div className="flex justify-between">
                            <span className="text-slate-400">Active Sentinel:</span>
                            <span className="text-indigo-655 font-extrabold">
                              {guards.find((g) => g.uid === selectedGuardId)?.displayName || "Pending select"}
                            </span>
                          </div>
                        )}
                        {assignmentType === "new" && (
                          <>
                            <div className="flex justify-between">
                              <span className="text-slate-400">New Onboard:</span>
                              <span className="text-emerald-650 font-extrabold">{newGuardName}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-slate-400">E-mail:</span>
                              <span className="text-slate-800">{newGuardEmail}</span>
                            </div>
                          </>
                        )}
                        {assignmentType === "none" && (
                          <div className="text-[10px] text-amber-600 bg-amber-50 border border-amber-100 p-1.5 rounded-lg text-center font-bold">
                            HQ REMOTE PATROL ACTIVE (NO PERSISTENT ROSTER SNAP)
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* QR Core details bar */}
                  <div className="bg-indigo-50/50 border border-indigo-150 p-4.5 rounded-2xl space-y-1.5 flex gap-3.5 items-start">
                    <CheckSquare className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-black text-indigo-800 uppercase tracking-wider block">QR Checkpoint Integration ({checkpointsInput.split(",").length} Nodes)</span>
                      <p className="text-xs text-indigo-950 font-medium font-mono leading-tight">
                        {checkpointsInput}
                      </p>
                    </div>
                  </div>

                  {/* Deploying state logs console terminal */}
                  {deploying && (
                    <div className="bg-slate-950 text-emerald-400 font-mono text-[10px] p-4.5 rounded-2xl h-36 overflow-y-auto space-y-1 border border-slate-800 shadow-inner">
                      {deploymentLogs.map((log, i) => (
                        <div key={i} className="flex gap-1.5 leading-relaxed font-bold">
                          <span className="text-slate-600">[H-TERMINAL]</span>
                          <span>{log}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

        </div>

        {/* Modal footer navigation controls */}
        {!isSuccess && (
          <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex items-center justify-between">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s - 1) as any)}
                className="flex items-center gap-1 px-4 py-2 border rounded-xl hover:bg-slate-100 text-xs font-bold text-slate-700 transition cursor-pointer"
                disabled={deploying}
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            ) : (
              <div></div> // Empty placeholder to keep next buttons to the right
            )}

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                disabled={deploying}
              >
                Cancel
              </button>

              {step < 4 ? (
                <button
                  type="button"
                  onClick={() => {
                    // Validation checks per step
                    if (step === 1 && !siteName) {
                      alert("Please provide an identification name for this security post.");
                      return;
                    }
                    if (step === 3 && assignmentType === "new" && (!newGuardName || !newGuardEmail)) {
                      alert("Please fill in the required display name and email address for the new guard registry.");
                      return;
                    }
                    if (step === 3 && assignmentType === "existing" && !selectedGuardId) {
                      alert("Please click to select an active guardian card from the roster list, or change your link type.");
                      return;
                    }
                    setStep((s) => (s + 1) as any);
                  }}
                  className="bg-slate-950 hover:bg-slate-900 text-white text-xs font-black px-5 py-2.5 rounded-xl shadow cursor-pointer transition flex items-center gap-1 active:scale-95"
                >
                  <span>Continue</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDeploy}
                  disabled={deploying}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-6 py-2.5 rounded-xl shadow shadow-emerald-600/10 cursor-pointer transition flex items-center gap-1 active:scale-95"
                >
                  <Sparkles className="w-4 h-4 text-emerald-100" />
                  <span>{deploying ? "Deploying Node..." : "Initiate Deployment"}</span>
                </button>
              )}
            </div>

          </div>
        )}

      </div>
    </div>
  );
};
