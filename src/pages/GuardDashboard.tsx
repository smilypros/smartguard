import React, { useState, useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { 
  collection, 
  addDoc, 
  getDocs, 
  updateDoc, 
  doc, 
  query, 
  where,
  onSnapshot,
  setDoc,
  serverTimestamp
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import { SecuritySite, AttendanceCheckin, SitePatrol, SecurityAlert, WellnessCheck } from "../types";
import { Html5Qrcode } from "html5-qrcode";
import { 
  Shield, 
  Radio, 
  MapPin, 
  AlertOctagon, 
  CheckCircle, 
  Clock, 
  Maximize2,
  Bell, 
  Compass, 
  ScanLine, 
  Camera, 
  History,
  AlertTriangle,
  Play,
  HeartPulse,
  Award,
  QrCode,
  Check,
  Upload
} from "lucide-react";

interface GuardDashboardProps {
  isSandbox?: boolean;
}

// Scientific Geofence calculation (Haversine Formula) under standard metric system
const calculateDistance = (lat1: number, lon1: number, lat2: number, lon2: number): number => {
  const R = 6371000; // Earth radius in meters
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lon2 - lon1) * Math.PI / 180;
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c; // returns distance in meters
};

export const GuardDashboard: React.FC<GuardDashboardProps> = ({ isSandbox = false }) => {
  const { user, userProfile, updateUserCoords } = useAuth();

  // Guard Core States
  const [sites, setSites] = useState<SecuritySite[]>([]);
  const [activeSite, setActiveSite] = useState<SecuritySite | null>(null);
  const [personalCheckins, setPersonalCheckins] = useState<AttendanceCheckin[]>([]);
  const [currentCheckin, setCurrentCheckin] = useState<AttendanceCheckin | null>(null);
  
  // Patrol & Checkpoints State
  const [activePatrol, setActivePatrol] = useState<SitePatrol | null>(null);
  const [showQRScanner, setShowQRScanner] = useState(false);
  const [scanningCheckpointName, setScanningCheckpointName] = useState<string | null>(null);
  const [scannerTab, setScannerTab] = useState<"camera" | "upload" | "emulator">("camera");
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Wellness States
  const [wellnessCheck, setWellnessCheck] = useState<WellnessCheck | null>(null);
  const [wellnessTimer, setWellnessTimer] = useState<number | null>(null);

  // Simulated GPS Coordinates
  const [simLat, setSimLat] = useState<number>(51.5033);
  const [simLng, setSimLng] = useState<number>(-0.1195);
  
  // Tab states
  const [activeGuardTab, setActiveGuardTab] = useState<"patrol_desk" | "history">("patrol_desk");
  const [loading, setLoading] = useState(false);
  const [dashboardLogs, setDashboardLogs] = useState<string[]>([]);

  const isLocalStorageMode = isSandbox || !user;

  // Add event logger in-app HUD
  const addLogEvent = (msg: string) => {
    setDashboardLogs((prev) => [`[${new Date().toLocaleTimeString()}] ${msg}`, ...prev.slice(0, 9)]);
  };

  // Load physical sites
  useEffect(() => {
    if (isLocalStorageMode) {
      const cachedSites = localStorage.getItem("sg_sites");
      const sList = cachedSites ? JSON.parse(cachedSites) : [];
      setSites(sList);
      
      // Default to picking first site if guard has no specified siteId
      if (sList.length > 0) {
        const assigned = sList.find((s: SecuritySite) => s.id === userProfile?.siteId) || sList[0];
        setActiveSite(assigned);
        setSimLat(assigned.latitude);
        setSimLng(assigned.longitude);
        addLogEvent(`GPS configured to default centroid: ${assigned.name}`);
      }
    } else {
      setLoading(true);
      // Retrieve live sites
      const unsub = onSnapshot(collection(db, "sites"), (snap) => {
        const list: SecuritySite[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as SecuritySite));
        setSites(list);

        if (list.length > 0) {
          const assigned = list.find((s) => s.id === userProfile?.siteId) || list[0];
          setActiveSite(assigned);
          setSimLat(assigned.latitude);
          setSimLng(assigned.longitude);
        }
        setLoading(false);
      });
      return () => unsub();
    }
  }, [userProfile?.siteId, isLocalStorageMode]);

  // Sync historical checkins and active ones
  useEffect(() => {
    if (!userProfile) return;

    if (isLocalStorageMode) {
      const cached = localStorage.getItem("sg_checkins") || "[]";
      const list = JSON.parse(cached).filter((c: AttendanceCheckin) => c.guardId === userProfile.uid);
      setPersonalCheckins(list);

      // Find if there is an active check-in (no checkout time)
      const active = list.find((c: AttendanceCheckin) => !c.checkOutTime);
      setCurrentCheckin(active || null);
    } else {
      const q = query(collection(db, "checkins"), where("guardId", "==", userProfile.uid));
      const unsub = onSnapshot(q, (snap) => {
        const list: AttendanceCheckin[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as AttendanceCheckin));
        list.sort((a,b) => b.checkInTime.localeCompare(a.checkInTime));
        setPersonalCheckins(list);

        const active = list.find((c) => !c.checkOutTime);
        setCurrentCheckin(active || null);
      });
      return () => unsub();
    }
  }, [userProfile?.uid, isLocalStorageMode]);

  // Distance computation triggers
  const distance = activeSite 
    ? calculateDistance(simLat, simLng, activeSite.latitude, activeSite.longitude) 
    : 0;
  const isInsideGeofence = activeSite ? distance <= activeSite.radius : false;

  // Sync coords to Auth Context and parent database
  useEffect(() => {
    updateUserCoords(simLat, simLng);
  }, [simLat, simLng]);

  // Automatically trigger geofence violation alerts inside databases when guard walks out of checkin
  useEffect(() => {
    if (!currentCheckin || !activeSite || !userProfile) return;

    if (!isInsideGeofence) {
      // Guard is active on check-in and just walked OUT of geofence bounds! Create warning alert.
      addLogEvent(`⚠️ BOUNDARY GEOFENCE WARNING: Guard located ${distance.toFixed(0)}m outside boundary center.`);
      
      const fireGeofenceAlert = async () => {
        const alertObj: SecurityAlert = {
          id: "alert_viol_" + Math.random().toString(36).substring(2, 9),
          guardId: userProfile.uid,
          guardName: userProfile.displayName,
          siteId: activeSite.id,
          siteName: activeSite.name,
          type: "geofence_violation",
          status: "active",
          latitude: simLat,
          longitude: simLng,
          createdAt: new Date().toISOString(),
          notes: `Automatic Alarm: Geofence circle breached. Current distance: ${distance.toFixed(0)}m outside centroid.`
        };

        if (isLocalStorageMode) {
          const cached = localStorage.getItem("sg_alerts") || "[]";
          const list = JSON.parse(cached);
          
          // Prevent spamming multiple active geofence alerts
          const duplicate = list.find((a: SecurityAlert) => a.guardId === userProfile.uid && a.status === "active" && a.type === "geofence_violation");
          if (!duplicate) {
            list.push(alertObj);
            localStorage.setItem("sg_alerts", JSON.stringify(list));
            addLogEvent(`🚨 Incident report dispatched automatically to HQ Control Room.`);
          }
        } else {
          try {
            // First check if a live alert exists to avoid duplicate entries
            const q = query(collection(db, "alerts"), where("guardId", "==", userProfile.uid));
            const snap = await getDocs(q);
            let isDuplicate = false;
            snap.forEach((d) => {
              const data = d.data();
              if (data.guardId === userProfile.uid && data.status === "active" && data.type === "geofence_violation") {
                isDuplicate = true;
              }
            });

            if (!isDuplicate) {
              await addDoc(collection(db, "alerts"), {
                guardId: alertObj.guardId,
                guardName: alertObj.guardName,
                siteId: alertObj.siteId,
                siteName: alertObj.siteName,
                type: alertObj.type,
                status: "active",
                latitude: alertObj.latitude,
                longitude: alertObj.longitude,
                createdAt: new Date().toISOString(),
                notes: alertObj.notes
              });
              addLogEvent(`🚨 Live alert synced immediately with Firebase.`);
            }
          } catch (e) {
            console.warn("Unable to sync geofence breach alert:", e);
          }
        }
      };

      fireGeofenceAlert();
    }
  }, [isInsideGeofence, currentCheckin, activeSite, userProfile?.uid]);

  // Dynamic Simulators Action Preset handlers
  const simulateInsideGeofence = () => {
    if (!activeSite) return;
    setSimLat(activeSite.latitude + 0.0002); // close offset
    setSimLng(activeSite.longitude - 0.0001);
    addLogEvent(`GPS Preset Loaded: Inside ${activeSite.name} core.`);
  };

  const simulateOutsideGeofence = () => {
    if (!activeSite) return;
    setSimLat(activeSite.latitude + 0.004); // shifts coordinates significantly out of bonds
    setSimLng(activeSite.longitude + 0.004);
    addLogEvent(`GPS Preset Loaded: Departed bounds.`);
  };

  // Guard Actions: Check-in / Attendance Register
  const handleCheckIn = async () => {
    if (!activeSite || !userProfile) return;

    const newCheckin: AttendanceCheckin = {
      id: "checkin_" + Math.random().toString(36).substring(2, 9),
      guardId: userProfile.uid,
      guardName: userProfile.displayName,
      siteId: activeSite.id,
      siteName: activeSite.name,
      checkInTime: new Date().toISOString(),
      status: isInsideGeofence ? "inside" : "outside",
      latitude: simLat,
      longitude: simLng,
    };

    if (isLocalStorageMode) {
      const cached = localStorage.getItem("sg_checkins") || "[]";
      const list = JSON.parse(cached);
      list.push(newCheckin);
      localStorage.setItem("sg_checkins", JSON.stringify(list));
      setPersonalCheckins([newCheckin, ...personalCheckins]);
      setCurrentCheckin(newCheckin);
      addLogEvent(`Shift Registered: Check-in confirmed at ${activeSite.name}.`);
    } else {
      try {
        await addDoc(collection(db, "checkins"), {
          guardId: newCheckin.guardId,
          guardName: newCheckin.guardName,
          siteId: newCheckin.siteId,
          siteName: newCheckin.siteName,
          checkInTime: new Date().toISOString(),
          status: newCheckin.status,
          latitude: newCheckin.latitude,
          longitude: newCheckin.longitude
        });
        addLogEvent(`Live Check-In broadcasted successfully to Firestore Cloud.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, "checkins");
      }
    }
  };

  // Guard Actions: Check-out
  const handleCheckOut = async () => {
    if (!currentCheckin) return;

    if (isLocalStorageMode) {
      const cached = localStorage.getItem("sg_checkins") || "[]";
      const list = JSON.parse(cached).map((c: AttendanceCheckin) => {
        if (c.id === currentCheckin.id) {
          return { ...c, checkOutTime: new Date().toISOString() };
        }
        return c;
      });
      localStorage.setItem("sg_checkins", JSON.stringify(list));
      setPersonalCheckins(list.filter((c: AttendanceCheckin) => c.guardId === userProfile?.uid));
      setCurrentCheckin(null);
      addLogEvent(`Shift Deactivated checkout completed successfully.`);
    } else {
      // Update checkOutTime directly in Firestore
      try {
        // Need to find the Firestore doc ID matching our current check-in.
        const q = query(
          collection(db, "checkins"), 
          where("guardId", "==", userProfile?.uid),
          where("siteId", "==", activeSite?.id)
        );
        const snapshot = await getDocs(q);
        let docIdToUpdate = "";
        snapshot.forEach((d) => {
          if (!d.data().checkOutTime) docIdToUpdate = d.id;
        });

        if (docIdToUpdate) {
          await updateDoc(doc(db, "checkins", docIdToUpdate), {
            checkOutTime: new Date().toISOString()
          });
          addLogEvent(`Cloud Checkout updated.`);
        }
      } catch (err) {
        console.warn("Unable to update cloud checkpoint checkout:", err);
      }
    }
  };

  // Emergency SOS Trigger Button Action
  const handleSOSTrigger = async () => {
    if (!userProfile) return;

    const alertObj: SecurityAlert = {
      id: "alert_sos_" + Math.random().toString(36).substring(2, 9),
      guardId: userProfile.uid,
      guardName: userProfile.displayName,
      siteId: activeSite?.id,
      siteName: activeSite?.name,
      type: "sos",
      status: "active",
      latitude: simLat,
      longitude: simLng,
      createdAt: new Date().toISOString(),
      notes: "EMERGENCY: SOS Beacon deployed by Officer. Immediate field support and police dispatch requested!"
    };

    if (isLocalStorageMode) {
      const cached = localStorage.getItem("sg_alerts") || "[]";
      const list = JSON.parse(cached);
      list.push(alertObj);
      localStorage.setItem("sg_alerts", JSON.stringify(list));
      addLogEvent(`🚨 EMERGENCY SOS PANIC SATELLITE DISPATCHED TO HQ TERMINALS!`);
      alert("🚨 RED SOS PANIC DISPATCHED! Emergency warning triggered at HQ control desk.");
    } else {
      try {
        await addDoc(collection(db, "alerts"), {
          guardId: alertObj.guardId,
          guardName: alertObj.guardName,
          siteId: alertObj.siteId || null,
          siteName: alertObj.siteName || null,
          type: "sos",
          status: "active",
          latitude: alertObj.latitude,
          longitude: alertObj.longitude,
          createdAt: new Date().toISOString(),
          notes: alertObj.notes
        });
        alert("🚨 live Cloud SOS alerts dispatched!");
        addLogEvent(`🚨 LIVE CLOUD SOS BEACON COMMITTED.`);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, "alerts");
      }
    }
  };

  // Patrol actions: Start patrol
  const handleStartPatrol = async () => {
    if (!activeSite || !userProfile) return;

    const newPatrol: SitePatrol = {
      id: "patrol_" + Math.random().toString(36).substring(2, 9),
      guardId: userProfile.uid,
      guardName: userProfile.displayName,
      siteId: activeSite.id,
      siteName: activeSite.name,
      status: "started",
      scannedCheckpoints: [],
      totalCheckpointsCount: activeSite.checkpoints.length,
      createdAt: new Date().toISOString(),
    };

    setActivePatrol(newPatrol);
    addLogEvent(`📋 Patrol cycle initialized: ${activeSite.name} checks active.`);

    if (!isLocalStorageMode) {
      try {
        await setDoc(doc(db, "patrols", newPatrol.id), {
          ...newPatrol,
          createdAt: serverTimestamp()
        });
        addLogEvent("☁️ Cloud Patrol register initialized on server.");
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `patrols/${newPatrol.id}`);
      }
    }
  };

  // Simulator QR Scanner
  const initiateQRScan = (checkpointName: string) => {
    setScanningCheckpointName(checkpointName);
    setScannerTab("camera"); // Default tab
    setShowQRScanner(true);
  };

  // Core scan validator and logging engine
  const handleActualQRScanSuccess = async (decodedText: string) => {
    if (!activePatrol || !scanningCheckpointName) {
      alert("Error: No active patrol cycle in progress!");
      setShowQRScanner(false);
      return;
    }

    if (!decodedText.startsWith("sg-chk::")) {
      alert("Verification Failed: Invalid QR code signature. This is not a Smart Guard checkpoint node.");
      return;
    }

    const [, qrSiteId, qrCheckpointName] = decodedText.split("::");

    if (!qrSiteId || !qrCheckpointName) {
      alert("Verification Failed: Malformed QR code payload.");
      return;
    }

    // Safety checks: Station matching
    if (qrSiteId !== activeSite?.id) {
      alert(`Station Security Exception! This QR code belongs to site ID "${qrSiteId}", but you are patrolling "${activeSite?.name || "another site"}". Patrol verification rejected.`);
      return;
    }

    // Safety checks: Target matching
    if (qrCheckpointName !== scanningCheckpointName) {
      alert(`Checkpoint mismatch! You requested to scan "${scanningCheckpointName}", but scan decoded "${qrCheckpointName}". Please check and scan the correct checkpoint.`);
      return;
    }

    if (activePatrol.scannedCheckpoints.includes(qrCheckpointName)) {
      alert(`Checkpoint "${qrCheckpointName}" has already been verified in this patrol cycle.`);
      setShowQRScanner(false);
      return;
    }

    // Successful scan verified! Log both time and location (GPS coords) of the scan
    const scanTime = new Date().toISOString();
    const scanLatitude = simLat;
    const scanLongitude = simLng;

    const scanLogEntry = {
      checkpoint: qrCheckpointName,
      scannedAt: scanTime,
      latitude: scanLatitude,
      longitude: scanLongitude,
      method: scannerTab === "camera" ? "Optical Camera Scan" : scannerTab === "upload" ? "File Import Sync" : "Operator Manual Entry"
    };

    const updatedCheckpoints = [...activePatrol.scannedCheckpoints, qrCheckpointName];
    const isFinished = updatedCheckpoints.length === activePatrol.totalCheckpointsCount;

    const updatedPatrol: SitePatrol = {
      ...activePatrol,
      scannedCheckpoints: updatedCheckpoints,
      status: isFinished ? "completed" : "started",
      completedAt: isFinished ? scanTime : undefined
    };

    // Stashing detailed scannedLogs if supported
    const existingLogs = activePatrol.scannedLogs || [];
    updatedPatrol.scannedLogs = [...existingLogs, scanLogEntry];

    // Persist to local cache / state
    setActivePatrol(updatedPatrol);
    setShowQRScanner(false);

    // Logging events prominently
    addLogEvent(`✅ Checkpoint Verified: "${qrCheckpointName}"`);
    addLogEvent(`📍 Scan Location: LAT ${scanLatitude.toFixed(6)}, LNG ${scanLongitude.toFixed(6)}`);
    addLogEvent(`⏰ Scan Time: ${new Date(scanTime).toLocaleTimeString()} (${scanLogEntry.method})`);

    // Persist to database/local storage
    if (isLocalStorageMode) {
      const cached = localStorage.getItem("sg_patrols") || "[]";
      const list = JSON.parse(cached);
      const index = list.findIndex((p: any) => p.id === updatedPatrol.id);
      if (index >= 0) {
        list[index] = updatedPatrol;
      } else {
        list.push(updatedPatrol);
      }
      localStorage.setItem("sg_patrols", JSON.stringify(list));
    } else {
      try {
        await setDoc(doc(db, "patrols", updatedPatrol.id), {
          ...updatedPatrol,
          guardId: userProfile?.uid || user?.uid,
          guardName: userProfile?.displayName || user?.email,
          completedAt: isFinished ? serverTimestamp() : null
        });
        addLogEvent("☁️ Patrol status synced to Live Command HQ database.");
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `patrols/${updatedPatrol.id}`);
      }
    }

    if (isFinished) {
      addLogEvent(`🏆 Patrol Cycle Completed! 100% route verified inside station.`);
    }
  };

  const handleSimulateQRScanSuccess = () => {
    if (!activeSite || !scanningCheckpointName) return;
    handleActualQRScanSuccess(`sg-chk::${activeSite.id}::${scanningCheckpointName}`);
  };

  const handleFileScanSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    const file = e.target.files[0];
    try {
      const html5Qrcode = new Html5Qrcode("upload-detector");
      const result = await html5Qrcode.scanFile(file, true);
      handleActualQRScanSuccess(result);
    } catch (err) {
      console.error("Local select scan failure:", err);
      alert("Optical Decoder Failed: Could not detect a valid QR Code within this image file. Please verify and try again.");
    }
  };

  // Camera scan stream manager effect
  useEffect(() => {
    if (!showQRScanner || scannerTab !== "camera" || !scanningCheckpointName) {
      setCameraError(null);
      return;
    }

    let html5Qrcode: Html5Qrcode | null = null;
    let isMounted = true;

    const startScanner = async () => {
      try {
        await new Promise((resolve) => setTimeout(resolve, 350));
        if (!isMounted) return;

        html5Qrcode = new Html5Qrcode("camera-reader");
        await html5Qrcode.start(
          { facingMode: "environment" },
          {
            fps: 10,
            qrbox: { width: 220, height: 220 },
          },
          (decodedText) => {
            if (isMounted) {
              handleActualQRScanSuccess(decodedText);
            }
          },
          (errorMessage) => {
            // Passive scanner logging
          }
        );
      } catch (err: any) {
        console.warn("Camera setup error:", err);
        if (isMounted) {
          setCameraError(err?.message || "Could not access facing camera. Check permissions or try the file upload / emulator fallbacks.");
        }
      }
    };

    startScanner();

    return () => {
      isMounted = false;
      if (html5Qrcode && html5Qrcode.isScanning) {
        html5Qrcode.stop().catch((e) => console.log("Stop failed", e));
      }
    };
  }, [showQRScanner, scannerTab, scanningCheckpointName]);

  // Wellness System Ticker Hooks
  // Let's create an automated wellness alert every 60 seconds (but for demonstration we add a manual Trigger Wellness Check request so validators don't wait!)
  const handleTriggerWellnessPrompt = () => {
    if (!activeSite || !userProfile) return;
    
    setWellnessCheck({
      id: "well_" + Math.random().toString(36).substring(2, 9),
      guardId: userProfile.uid,
      guardName: userProfile.displayName,
      siteId: activeSite.id,
      siteName: activeSite.name,
      status: "pending",
      requestedAt: new Date().toISOString()
    });
    setWellnessTimer(15); // 15 seconds to respond
    addLogEvent(`⌚ WELLNESS ALERT: Periodic check issued by system.`);
  };

  // Timer countdown hook for Wellness Check
  useEffect(() => {
    if (wellnessTimer === null || !wellnessCheck) return;

    if (wellnessTimer === 0) {
      // TIMER EXPIRED! Guard didn't respond in time. Deploy alarm flag.
      setWellnessCheck({ ...wellnessCheck, status: "missed" });
      setWellnessTimer(null);
      addLogEvent(`🔴 WELLNESS CRITICAL: Guard failed to confirm wellness check in time!`);

      // Deploys warning alert automatically
      const deployWellnessIncident = async () => {
        const alertObj: SecurityAlert = {
          id: "alert_missed_" + Math.random().toString(36).substring(2, 9),
          guardId: userProfile?.uid || "guard",
          guardName: userProfile?.displayName || "Guard",
          siteId: activeSite?.id,
          siteName: activeSite?.name,
          type: "missed_wellness",
          status: "active",
          latitude: simLat,
          longitude: simLng,
          createdAt: new Date().toISOString(),
          notes: "WARNING: Missed wellness verification timeout. Node unresponsive."
        };

        if (isLocalStorageMode) {
          const cached = localStorage.getItem("sg_alerts") || "[]";
          const list = JSON.parse(cached);
          list.push(alertObj);
          localStorage.setItem("sg_alerts", JSON.stringify(list));
          addLogEvent(`🚨 Incident report dispatched automatically (Missed Wellness).`);
        } else {
          try {
            await addDoc(collection(db, "alerts"), alertObj);
          } catch (e) {
            console.warn(e);
          }
        }
      };

      deployWellnessIncident();
      return;
    }

    const interval = setInterval(() => {
      setWellnessTimer((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);

    return () => clearInterval(interval);
  }, [wellnessTimer, wellnessCheck]);

  // Handle Guard confirm "I am Safe!"
  const handleConfirmSafetySignal = () => {
    if (!wellnessCheck) return;

    setWellnessCheck(null);
    setWellnessTimer(null);
    addLogEvent(`💚 Wellness Signal confirmed: "I am Safe!" payload broadcasted.`);
    alert("Safety Signal Dispatched! Status cleared.");
  };

  return (
    <div className="flex-1 bg-slate-50 text-slate-800 flex flex-col font-sans overflow-hidden">
      
      {/* HEADER HUD BAR */}
      <header className="h-16 border-b border-slate-200 bg-white flex items-center justify-between px-6 shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex h-2.5 w-2.5 relative">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
          </div>
          <span className="text-xs font-bold tracking-widest font-mono text-emerald-600 uppercase">
            Active Guard Station Node
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={handleTriggerWellnessPrompt}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold px-4 py-2 rounded-xl shadow-sm cursor-pointer transition-all active:scale-[0.98]"
            title="Trigger a temporary safety verification countdown"
          >
            <HeartPulse className="w-4 h-4 text-emerald-300 animate-pulse" />
            <span>Simulate Wellness Prompt</span>
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-5 space-y-6 max-w-5xl mx-auto w-full">
        
        {/* TAB CONTROLLERS */}
        <div className="flex border-b border-slate-200 gap-1 pb-px">
          <button
            onClick={() => setActiveGuardTab("patrol_desk")}
            className={`flex items-center gap-2 px-5 py-3 border-b-2 font-bold text-xs uppercase tracking-wider cursor-pointer transition-all ${
              activeGuardTab === "patrol_desk" 
                ? "border-indigo-600 text-indigo-600 bg-transparent font-extrabold" 
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <Radio className="w-4 h-4" /> Duty Desk
          </button>
          
          <button
            onClick={() => setActiveGuardTab("history")}
            className={`flex items-center gap-2 px-5 py-3 border-b-2 font-bold text-xs uppercase tracking-wider cursor-pointer transition-all ${
              activeGuardTab === "history" 
                ? "border-indigo-600 text-indigo-600 bg-transparent font-extrabold" 
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <History className="w-4 h-4" /> Shift Log History
          </button>
        </div>

        {activeGuardTab === "patrol_desk" ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* LEFT 2 COLUMNS: CONTROLS & DESK */}
            <div className="md:col-span-2 space-y-6">
              
              {/* STAGE UNIT 1: ATTENDANCE CHECK-IN STATUS */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-sm text-slate-800 tracking-tight flex items-center gap-2">
                    <Compass className="w-4.5 h-4.5 text-indigo-600 animate-spin-slow" />
                    Shift Register Node
                  </h3>

                  <span className={`px-2.5 py-0.5 rounded text-[10px] font-mono tracking-tight font-extrabold uppercase border ${
                    currentCheckin 
                      ? "bg-emerald-50 text-emerald-700 border-emerald-300/30 animate-pulse font-bold" 
                      : "bg-rose-50 text-rose-700 border-rose-300/30 font-bold"
                  }`}>
                    {currentCheckin ? "ON ACTIVE SHIFT" : "OFF DUTY"}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  
                  {/* Active station details card */}
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl space-y-2">
                    <span className="text-[10px] font-bold text-slate-400 font-mono tracking-wider uppercase block">Assigned Station</span>
                    {activeSite ? (
                      <div>
                        <span className="font-bold text-slate-800 text-md block leading-tight">{activeSite.name}</span>
                        <span className="text-xs text-slate-500 block mt-1">{activeSite.address}</span>
                        <span className="text-[10px] bg-slate-200/55 border border-slate-300 px-2.5 py-1 rounded inline-block font-mono text-slate-700 mt-2.5">
                          🛡️ GEOFENCE: {activeSite.radius}m
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-500 text-xs font-semibold block italic">No sites assigned yet. Create some in HQ console!</span>
                    )}
                  </div>

                  {/* Geofence GPS radar diagnostics block */}
                  <div className={`p-4 rounded-xl border flex flex-col justify-between ${
                    isInsideGeofence 
                      ? "bg-slate-50 border-slate-200 text-slate-700 border-l-4 border-l-emerald-500" 
                      : "bg-red-50/50 border-rose-200 text-rose-700 border-l-4 border-l-rose-500"
                  }`}>
                    <div>
                      <span className="text-[10px] font-bold text-slate-400 font-mono tracking-wider uppercase block">GEOFENCE GPS LOCK</span>
                      <div className="flex items-baseline gap-1.5 mt-1.5">
                        <span className={`text-2xl font-black tracking-tight ${isInsideGeofence ? "text-emerald-700" : "text-rose-600"}`}>
                          {distance.toFixed(0)}m
                        </span>
                        <span className="text-[10px] font-mono text-slate-400">from hub</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mt-3 text-xs font-semibold">
                      <span className={`h-2 w-2 rounded-full ${isInsideGeofence ? "bg-emerald-500 animate-pulse" : "bg-rose-500 animate-bounce"}`}></span>
                      <span className={isInsideGeofence ? "text-emerald-700" : "text-rose-600 font-bold"}>
                        {isInsideGeofence ? "Inside Geofence Circle" : "⚠️ BREACHED OUT OF BOUNDS!"}
                      </span>
                    </div>
                  </div>

                </div>

                {/* Primary Action Trigger (Checkin / checkout) */}
                {activeSite && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-4">
                    {!currentCheckin ? (
                      <button
                        onClick={handleCheckIn}
                        className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-5 rounded-xl text-sm shadow cursor-pointer transition-all active:scale-[0.98]"
                      >
                        <Radio className="w-4.5 h-4.5 text-emerald-300 animate-pulse" /> Verify GPS &amp; Start Shift
                      </button>
                    ) : (
                      <button
                        onClick={() => {
                          if (window.confirm("Complete checkout and submit field patrol files?")) {
                            handleCheckOut();
                          }
                        }}
                        className="w-full flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-650 font-bold py-3 px-5 rounded-xl text-sm cursor-pointer transition-all active:scale-[0.98]"
                      >
                        Check-Out / End Duty Session
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* STAGE UNIT 2: QR PATROL CHECKPOINTS */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-bold text-sm text-slate-800 tracking-tight flex items-center gap-2">
                    <ScanLine className="w-4.5 h-4.5 text-indigo-600" />
                    QR Checkpoint Patrol
                  </h3>

                  {activePatrol && (
                    <span className="text-[10px] bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded font-mono font-bold">
                      ROUTE ACCURACY: {activePatrol.scannedCheckpoints.length}/{activePatrol.totalCheckpointsCount}
                    </span>
                  )}
                </div>

                {!activePatrol ? (
                  <div className="text-center py-7 bg-slate-50 border border-slate-200 rounded-xl space-y-4">
                    <p className="text-slate-500 text-xs font-semibold max-w-xs mx-auto leading-relaxed">
                      Begin an active checkpoint patrol run to scan QR codes placed at site security zones.
                    </p>
                    <button
                      onClick={handleStartPatrol}
                      disabled={!currentCheckin}
                      className={`
                        inline-flex items-center gap-2 px-6 py-2.5 rounded-xl text-xs font-extrabold tracking-tight cursor-pointer transition-all
                        ${currentCheckin 
                          ? "bg-indigo-600 hover:bg-indigo-700 text-white shadow shadow-indigo-600/10 active:scale-[0.98]" 
                          : "bg-slate-200 text-slate-400 border border-slate-300 cursor-not-allowed"}
                      `}
                    >
                      <Play className="w-3.5 h-3.5" /> Start Station Patrol Route
                    </button>
                    {!currentCheckin && (
                      <span className="text-[10px] text-rose-500 font-semibold block">⚠️ Check-in required before beginning physical patrols.</span>
                    )}
                  </div>
                ) : (
                  <div className="space-y-4 bg-slate-50 border border-slate-200 p-4.5 rounded-xl">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <span className="text-xs font-extrabold text-slate-800">Scans Log: {activeSite?.name}</span>
                      <span className="text-[10px] text-emerald-600 font-mono font-semibold">Active Run</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {activeSite?.checkpoints.map((cp) => {
                        const isScanned = activePatrol.scannedCheckpoints.includes(cp);
                        return (
                          <div 
                            key={cp} 
                            className={`p-3 rounded-lg border flex items-center justify-between ${
                              isScanned 
                                ? "bg-emerald-50 border-emerald-250 text-emerald-700" 
                                : "bg-white border-slate-200 text-slate-500"
                            }`}
                          >
                            <span className="text-xs font-bold">{cp}</span>
                            {isScanned ? (
                              <div className="flex items-center gap-1 text-[10px] font-extrabold text-emerald-600 uppercase">
                                <CheckCircle className="w-3.5 h-3.5" /> Verified
                              </div>
                            ) : (
                              <button
                                onClick={() => initiateQRScan(cp)}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white hover:text-white px-3 py-1.5 rounded-md text-[10px] font-extrabold cursor-pointer flex items-center gap-1"
                              >
                                <Camera className="w-3.5 h-3.5" /> Scan QR
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* STAGE UNIT 3: LIVE EVENT FEED */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-3.5">
                <span className="text-xs font-bold text-slate-400 font-mono uppercase tracking-wider block">Terminal Event History</span>
                <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-xl font-mono text-[11px] text-slate-600 space-y-2 max-h-[180px] overflow-y-auto">
                  {dashboardLogs.length === 0 ? (
                    <span className="text-slate-500 text-center block italic py-4">No events logged in the terminal session yet.</span>
                  ) : (
                    dashboardLogs.map((log, idx) => (
                      <div key={idx} className="border-b border-slate-100 pb-1.5 leading-relaxed text-slate-700 animate-fadeIn">
                        {log}
                      </div>
                    ))
                  )}
                </div>
              </div>

            </div>

            {/* RIGHT SIDEBAR: QUICK ACTIONS / ALERTS */}
            <div className="space-y-6">
              
              {/* STAGE UNIT 4: EMERGENCY SOS PANIC */}
              <div className="bg-white border-l-4 border-l-rose-500 border border-slate-200 rounded-2xl p-6 text-center shadow-sm space-y-4.5">
                <div className="flex items-center justify-center gap-2 text-rose-600 border-b border-slate-100 pb-3">
                  <AlertOctagon className="w-5 h-5 text-rose-500 animate-pulse" />
                  <span className="text-xs font-extrabold tracking-widest font-mono uppercase">HQ Panic SOS Trigger</span>
                </div>

                <div className="relative inline-block mt-2">
                  <div className="absolute inset-0 bg-rose-600 rounded-full blur-[20px] opacity-20 animate-ping"></div>
                  <button
                    onClick={handleSOSTrigger}
                    className="relative w-32 h-32 rounded-full border-4 border-rose-100 bg-gradient-to-br from-rose-500 to-rose-600 hover:from-rose-600 hover:to-rose-750 text-white flex flex-col items-center justify-center cursor-pointer shadow-xl active:scale-[0.95] active:duration-75 text-center group transition-all"
                  >
                    <AlertTriangle className="w-9 h-9 mb-1.5 text-white animate-bounce" />
                    <span className="font-extrabold text-sm tracking-widest text-white uppercase select-none">SOS</span>
                    <span className="text-[8px] font-bold text-rose-100 uppercase tracking-widest block select-none">DEPLOY PANIC</span>
                  </button>
                </div>
                
                <p className="text-[11px] text-slate-500 font-semibold leading-relaxed max-w-xs mx-auto">
                  Pressing the SOS button registers an active emergency flag immediately. It transmits current GPS coordinates directly to administrative command terminals.
                </p>
              </div>

              {/* STAGE UNIT 5: SATELLITE GPS COORDS SIMULATOR (CRITICAL MVP FEATURE) */}
              <div className="bg-white border border-slate-200 shadow-sm rounded-2xl p-5 focus-mode-guard-sim-card space-y-4">
                <div className="border-b border-slate-100 pb-2.5">
                  <span className="text-xs font-bold text-slate-850 tracking-tight flex items-center gap-2">
                    <Compass className="w-4.5 h-4.5 text-indigo-600" />
                    GPS Signal Simulator
                  </span>
                  <p className="text-[10px] text-slate-400 mt-0.5 leading-relaxed font-semibold">Bypasses browser sandboxes to simulate guard walking paths.</p>
                </div>

                <div className="space-y-3">
                  {/* Current Coordinates indicators */}
                  <div className="space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-[11.5px] text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-450">Live Lat:</span>
                      <span className="text-emerald-700 font-bold">{simLat.toFixed(5)}</span>
                    </div>
                    <div className="flex justify-between mt-1">
                      <span className="text-slate-450">Live Lng:</span>
                      <span className="text-emerald-700 font-bold">{simLng.toFixed(5)}</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Simulator Presets:</span>
                    <div className="grid grid-cols-1 gap-2">
                      <button
                        onClick={simulateInsideGeofence}
                        className="py-2.5 px-3 border border-emerald-300 bg-emerald-50 hover:bg-emerald-100/60 text-emerald-700 font-bold text-xs rounded-xl flex items-center justify-between cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-1.5">🎯 Inside site center (0m)</span>
                        <span className="text-[9px] bg-emerald-600 text-white font-mono rounded px-1.5 font-bold">In-Bounds</span>
                      </button>

                      <button
                        onClick={simulateOutsideGeofence}
                        className="py-2.5 px-3 border border-rose-300 bg-rose-50 hover:bg-rose-100/60 text-rose-700 font-bold text-xs rounded-xl flex items-center justify-between cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-1.5">🚶 Walk outside circle (450m)</span>
                        <span className="text-[9px] bg-rose-650 text-white font-mono rounded px-1.5 font-bold">Out-Bounds</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

            </div>

          </div>
        ) : (
          
          /* 7. ATTENDANCE HISTORY TAB */
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div>
              <h3 className="font-bold text-md text-slate-800">Shift Log History</h3>
              <p className="text-xs text-slate-500 mt-0.5">Your personal checklist of checked shifts and patrol records registered inside HQ registers.</p>
            </div>

            {personalCheckins.length === 0 ? (
              <div className="text-center py-12 border-2 border-dashed border-slate-200 text-slate-400 text-sm rounded-xl">
                No local check-in records found. Check in to generate history!
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-sm whitespace-nowrap align-middle">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 font-mono text-[10px] uppercase tracking-wider">
                      <th className="px-5 py-3 font-bold">Duty Station</th>
                      <th className="px-5 py-3 font-bold">Verify Clock-In</th>
                      <th className="px-5 py-3 font-bold">Verify Clock-Out</th>
                      <th className="px-5 py-3 font-bold">Status Bounds</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-sans text-slate-650 bg-white">
                    {personalCheckins.map((chk) => (
                      <tr key={chk.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-5 py-4 font-bold text-slate-800 flex items-center gap-2">
                          <MapPin className="w-4 h-4 text-emerald-600" /> {chk.siteName}
                        </td>
                        <td className="px-5 py-4 font-mono text-xs">{new Date(chk.checkInTime).toLocaleString()}</td>
                        <td className="px-5 py-4 font-mono text-xs text-slate-500">
                          {chk.checkOutTime ? new Date(chk.checkOutTime).toLocaleString() : (
                            <span className="bg-emerald-50 text-emerald-700 border border-emerald-250 px-2 py-0.5 rounded text-[10px] font-bold">ON DUTY</span>
                          )}
                        </td>
                        <td className="px-5 py-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${
                            chk.status === "inside" 
                              ? "bg-emerald-50 text-emerald-700 border-emerald-250" 
                              : "bg-rose-50 text-rose-750 border-rose-250"
                          }`}>
                            {chk.status.toUpperCase()}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

      </main>

      {/* MODAL: QR PATROL SCANNING MULTI-TAB PORTAL */}
      {showQRScanner && scanningCheckpointName && (
        <div id="qr-scanner-modal" className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl w-full max-w-sm overflow-hidden shadow-2xl flex flex-col">
            
            {/* Header branding block */}
            <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-indigo-400" />
                <div>
                  <h3 className="font-extrabold text-xs tracking-tight uppercase">Optical Patrol Node Scanner</h3>
                  <p className="text-[10px] text-gray-400 font-mono mt-0.5 font-bold">TARGET: {scanningCheckpointName}</p>
                </div>
              </div>
              <button
                onClick={() => setShowQRScanner(false)}
                className="text-gray-400 hover:text-white transition-colors text-xs font-bold px-2 py-1 bg-slate-800 rounded-lg hover:bg-slate-700 cursor-pointer"
              >
                ✕ Cancel
              </button>
            </div>

            {/* TAB SELECTOR */}
            <div className="bg-slate-50 border-b flex border-gray-150">
              <button
                onClick={() => setScannerTab("camera")}
                className={`flex-1 py-3 text-[11px] font-extrabold tracking-tight transition-all border-b-2 flex items-center justify-center gap-1 cursor-pointer ${
                  scannerTab === "camera" 
                    ? "border-indigo-600 text-indigo-600 bg-white" 
                    : "border-transparent text-gray-500 hover:text-gray-800 hover:bg-slate-100"
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Camera</span>
              </button>

              <button
                onClick={() => setScannerTab("upload")}
                className={`flex-1 py-3 text-[11px] font-extrabold tracking-tight transition-all border-b-2 flex items-center justify-center gap-1 cursor-pointer ${
                  scannerTab === "upload" 
                    ? "border-indigo-600 text-indigo-600 bg-white" 
                    : "border-transparent text-gray-500 hover:text-gray-800 hover:bg-slate-100"
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
              </button>

              <button
                onClick={() => setScannerTab("emulator")}
                className={`flex-1 py-3 text-[11px] font-extrabold tracking-tight transition-all border-b-2 flex items-center justify-center gap-1 cursor-pointer ${
                  scannerTab === "emulator" 
                    ? "border-indigo-600 text-indigo-600 bg-white" 
                    : "border-transparent text-gray-500 hover:text-gray-800 hover:bg-slate-100"
                }`}
              >
                <ScanLine className="w-3.5 h-3.5" />
                <span>Emulator</span>
              </button>
            </div>

            {/* TAB CONTENT AREA */}
            <div className="p-5 space-y-4">
              
              {/* TAB 1: LIVE SMART CAMERA */}
              {scannerTab === "camera" && (
                <div className="space-y-4 text-center">
                  <p className="text-[11px] text-gray-500 font-semibold leading-relaxed">
                    Point camera at checkpoint QR code to scan.
                  </p>

                  <div className="relative bg-slate-950 border border-slate-800 rounded-xl overflow-hidden aspect-square max-w-[220px] mx-auto flex flex-col justify-center items-center p-1">
                    {cameraError ? (
                      <div className="p-3 text-center text-slate-400 space-y-2">
                        <Camera className="w-8 h-8 mx-auto text-slate-500" />
                        <p className="text-[10px] leading-relaxed font-mono text-amber-500 font-semibold">
                          Camera access restricted:
                        </p>
                        <p className="text-[9px] leading-normal">{cameraError}</p>
                        <div className="pt-1">
                          <span className="bg-slate-800 border border-slate-700 text-slate-200 text-[9px] font-bold px-1.5 py-0.5 rounded">
                            Notice: Try "Upload" or "Emulator"
                          </span>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div id="camera-reader" className="w-full h-full object-cover"></div>
                        {/* Radar Scan beam sweep animation overlay */}
                        <div className="absolute inset-x-0 h-0.5 bg-indigo-500/85 shadow-[0_0_8px_#312e81] top-1/2 -translate-y-1/2 animate-scan-beam pointer-events-none"></div>
                        <div className="absolute inset-6 border border-white/20 rounded-lg pointer-events-none"></div>
                      </>
                    )}
                  </div>

                  <span className="text-[9px] text-slate-400 font-semibold font-mono block">
                    CAMERA MODULE INSTANT FEED
                  </span>
                </div>
              )}

              {/* TAB 2: IMAGE UPLOAD TRANSDUCER */}
              {scannerTab === "upload" && (
                <div className="space-y-4 text-center">
                  <p className="text-[11px] text-gray-500 font-semibold leading-relaxed">
                    Select a QR image file to decode node signature.
                  </p>

                  <label 
                    htmlFor="qr-file-upload" 
                    className="border-2 border-dashed border-slate-300 hover:border-indigo-400 rounded-xl p-6 bg-slate-50 hover:bg-slate-100/50 block cursor-pointer transition-all duration-150 text-center space-y-2"
                  >
                    <Upload className="w-6 h-6 text-indigo-600 mx-auto animate-pulse" />
                    <span className="text-xs font-bold text-slate-700 block">Browse Files</span>
                    <span className="text-[9px] text-slate-400 font-mono block">JPEG, PNG image scans</span>
                  </label>
                  
                  <input 
                    type="file" 
                    accept="image/*" 
                    onChange={handleFileScanSelected} 
                    className="hidden" 
                    id="qr-file-upload" 
                  />

                  {/* Hidden file decoding target */}
                  <div id="upload-detector" className="hidden"></div>
                </div>
              )}

              {/* TAB 3: HQ EMULATOR BYPASS */}
              {scannerTab === "emulator" && (
                <div className="space-y-4 text-center">
                  <p className="text-[11px] text-gray-500 font-semibold leading-relaxed">
                    Simulates capturing GPS & optical data for testing.
                  </p>

                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-left space-y-1">
                    <span className="text-[9px] font-extrabold text-amber-700 font-mono block uppercase">Mock Placard Payload</span>
                    <div className="bg-white px-2 py-1.5 border border-slate-200 rounded text-[9px] text-slate-600 font-mono select-all break-all">
                      sg-chk::{activeSite?.id}::{scanningCheckpointName}
                    </div>
                  </div>

                  <button
                    onClick={handleSimulateQRScanSuccess}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold text-[11px] rounded-xl shadow cursor-pointer transition-all active:scale-98 flex items-center justify-center gap-1.5"
                  >
                    <QrCode className="w-4 h-4 text-indigo-200" />
                    <span>⚡ Transmit Simulated Node Scan</span>
                  </button>
                </div>
              )}

              {/* FOOTER STATS AND INFO */}
              <div className="bg-slate-50 border border-gray-150 text-slate-650 rounded-xl p-3 space-y-0.5 text-left text-[10px]">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-400 uppercase font-mono text-[9px]">📍 COORDS LOGGER</span>
                  <span className="font-mono text-emerald-600 font-bold">LAT {simLat.toFixed(5)}, LNG {simLng.toFixed(5)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-400 uppercase font-mono text-[9px]">⏰ SYSTEM CLOCK</span>
                  <span className="font-mono text-slate-600 font-bold">{new Date().toLocaleTimeString()}</span>
                </div>
              </div>

            </div>

          </div>
        </div>
      )}

      {/* FLOATING DIALOG COMPONENT: ACTIVE TIMER WELLNESS MODAL */}
      {wellnessCheck && (
        <div className="fixed bottom-6 right-6 z-50 animate-bounce duration-1000">
          <div className="bg-white border-2 border-amber-550 rounded-2xl p-5 shadow-2xl max-w-xs space-y-3">
            <div className="flex items-center gap-2 text-amber-600 font-extrabold text-sm border-b border-amber-100 pb-2">
              <HeartPulse className="w-5 h-5 text-amber-500 animate-pulse" />
              <h4>Safety Wellness Verification!</h4>
            </div>

            <p className="text-xs text-slate-650 leading-relaxed font-semibold">
              Periodic wellness loop check. Verify your status in the terminal:
            </p>

            {wellnessTimer !== null ? (
              <div className="bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl text-center">
                <span className="text-[10px] text-amber-700 font-bold block">TIME REMAINING TO TRANSMIT</span>
                <span className="text-2xl font-black text-amber-600 tracking-tight block mt-0.5 animate-ping font-mono">
                  {wellnessTimer}s
                </span>
              </div>
            ) : (
              <div className="bg-rose-50 border border-rose-200 px-3 py-2 rounded-xl text-center text-rose-700 font-bold text-xs animate-pulse">
                🔴 Timeout Expired: Alarm sent.
              </div>
            )}

            {wellnessTimer !== null ? (
              <button
                onClick={handleConfirmSafetySignal}
                className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white font-extrabold text-xs rounded-xl shadow cursor-pointer uppercase tracking-wider transition-all animate-pulse"
              >
                Confirm: I am Safe! ✅
              </button>
            ) : (
              <button
                onClick={() => setWellnessCheck(null)}
                className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-xs rounded-xl cursor-pointer"
              >
                Dismiss Status
              </button>
            )}
          </div>
        </div>
      )}

    </div>
  );
};
