import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { SecuritySite, UserProfile, SecurityAlert } from "../types";

interface SafetyMapProps {
  sites: SecuritySite[];
  guards: UserProfile[];
  alerts: SecurityAlert[];
  selectedSiteId?: string | null;
  selectedGuardId?: string | null;
  zoomLevel?: number;
  heightClass?: string;
  interactive?: boolean;
}

export const SafetyMap: React.FC<SafetyMapProps> = ({
  sites,
  guards,
  alerts,
  selectedSiteId,
  selectedGuardId,
  zoomLevel = 13,
  heightClass = "h-[450px]",
  interactive = true,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);

  // Initialize Map
  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    // Default coordinates: center of London or generic fallback
    const defaultCenter: L.LatLngExpression = [51.505, -0.09];

    const map = L.map(mapContainerRef.current, {
      center: defaultCenter,
      zoom: zoomLevel,
      zoomControl: interactive,
      dragging: interactive,
      scrollWheelZoom: interactive ? "center" : false,
      doubleClickZoom: interactive,
      boxZoom: interactive,
    });

    // Dark styled map tiles (perfect for modern high-tech SaaS vibe)
    L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
      maxZoom: 20,
    }).addTo(map);

    mapInstanceRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    // Minor fix for Leaflet resize issues in dynamic flexboxes
    setTimeout(() => {
      map.invalidateSize();
    }, 100);

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [zoomLevel, interactive]);

  // Handle markers and drawing overlays
  useEffect(() => {
    const map = mapInstanceRef.current;
    const layerGroup = layerGroupRef.current;
    if (!map || !layerGroup) return;

    // Clear previous elements
    layerGroup.clearLayers();

    const bounds: L.LatLngTuple[] = [];

    // 1. Render sites with circular transparent geofences
    sites.forEach((site) => {
      const siteLatLng: L.LatLngTuple = [site.latitude, site.longitude];
      bounds.push(siteLatLng);

      // Draw geofence circle
      L.circle(siteLatLng, {
        radius: site.radius,
        color: "#10b981", // emerald-500
        fillColor: "#10b981",
        fillOpacity: 0.15,
        weight: 1.5,
        dashArray: "4, 6",
      })
        .bindTooltip(`<strong>Site Geofence: ${site.name}</strong><br>Radius: ${site.radius}m`, {
          permanent: false,
          direction: "top",
        })
        .addTo(layerGroup);

      // Draw active center pin using custom CSS DivIcon
      const siteIcon = L.divIcon({
        className: "custom-site-marker",
        html: `
          <div class="relative flex items-center justify-center">
            <div class="absolute w-8 h-8 bg-emerald-500/20 rounded-full animate-ping"></div>
            <div class="relative bg-emerald-700 text-white p-1.5 rounded-lg border-2 border-white shadow-lg flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
              </svg>
            </div>
          </div>
        `,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });

      L.marker(siteLatLng, { icon: siteIcon })
        .bindPopup(`
          <div class="p-1">
            <h4 class="font-bold text-gray-800 text-sm">${site.name}</h4>
            <p class="text-xs text-gray-500 mt-0.5">${site.address}</p>
            <div class="mt-2 text-[10px] bg-slate-100 px-2 py-1 rounded inline-block font-mono">
              GPS: ${site.latitude.toFixed(5)}, ${site.longitude.toFixed(5)}
            </div>
          </div>
        `)
        .addTo(layerGroup);
    });

    // 2. Plot Guard Locations
    guards.forEach((guard) => {
      if (guard.latitude === undefined || guard.longitude === undefined) return;
      const guardLatLng: L.LatLngTuple = [guard.latitude, guard.longitude];
      bounds.push(guardLatLng);

      const isOnline = guard.status === "online";
      const markerColor = isOnline ? "bg-emerald-500" : "bg-slate-400";
      const pingShadow = isOnline ? "bg-emerald-500/40 animate-ping" : "";

      const guardIcon = L.divIcon({
        className: "custom-guard-marker",
        html: `
          <div class="relative flex items-center justify-center">
            <div class="absolute w-10.5 h-10.5 ${pingShadow} rounded-full"></div>
            <div class="relative rounded-full border-2 border-white shadow-lg overflow-hidden flex items-center justify-center w-8 h-8 ${isOnline ? "bg-indigo-600" : "bg-slate-500"} text-white">
              <span class="text-[10px] font-bold tracking-tight">${guard.displayName.substring(0, 2).toUpperCase()}</span>
            </div>
            <span class="absolute -right-1 -bottom-1 flex h-3 w-3">
              <span class="relative inline-flex rounded-full h-3 w-3 ${markerColor} border border-white"></span>
            </span>
          </div>
        `,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
      });

      L.marker(guardLatLng, { icon: guardIcon })
        .bindPopup(`
          <div class="p-1">
            <div class="flex items-center gap-2">
              <span class="font-bold text-gray-800 text-sm">${guard.displayName}</span>
              <span class="px-1.5 py-0.2 text-[9px] rounded-full text-white ${isOnline ? "bg-emerald-500" : "bg-slate-400"} uppercase font-mono">
                ${guard.status}
              </span>
            </div>
            <p class="text-xs text-gray-500 mt-1">Assigned Site: ${guard.siteName || "None Assigned"}</p>
            <p class="text-xs text-gray-500">Contact: ${guard.phoneNumber || "No Phone"}</p>
            <p class="text-[10px] text-gray-400 mt-2 font-mono">Last updated: ${new Date(guard.lastActive).toLocaleTimeString()}</p>
          </div>
        `)
        .addTo(layerGroup);
    });

    // 3. Highlight Active Alerts
    alerts.forEach((alert) => {
      if (alert.latitude === undefined || alert.longitude === undefined) return;
      const alertLatLng: L.LatLngTuple = [alert.latitude, alert.longitude];
      bounds.push(alertLatLng);

      const isSOS = alert.type === "sos";
      const iconHTML = isSOS 
        ? `
          <div class="relative flex items-center justify-center">
            <div class="absolute w-12 h-12 bg-rose-500/50 rounded-full animate-ping"></div>
            <div class="relative bg-rose-600 text-white p-2 border-2 border-white rounded-full shadow-2xl flex items-center justify-center animate-bounce">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>
          </div>
        `
        : `
          <div class="relative flex items-center justify-center">
            <div class="absolute w-10.5 h-10.5 bg-amber-500/40 rounded-full animate-ping"></div>
            <div class="relative bg-amber-500 text-white p-1.5 border-2 border-white rounded-full shadow-lg flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="8" x2="12" y2="12"/>
                <line x1="12" y1="16" x2="12.01" y2="16"/>
              </svg>
            </div>
          </div>
        `;

      const alertIcon = L.divIcon({
        className: "custom-alert-marker",
        html: iconHTML,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      });

      L.marker(alertLatLng, { icon: alertIcon })
        .bindPopup(`
          <div class="p-1">
            <div class="flex items-center gap-1.5 text-rose-600 font-bold text-xs uppercase tracking-wide">
              <span class="flex h-2 w-2 relative">
                <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                <span class="relative inline-flex rounded-full h-2 w-2 bg-rose-600"></span>
              </span>
              ⚠️ ${alert.type.replace("_", " ")} Alert
            </div>
            <h4 class="font-bold text-gray-800 text-sm mt-1">Guard: ${alert.guardName}</h4>
            <p class="text-xs text-gray-600 mt-0.5">Location ID: ${alert.siteName || "GPS Location"}</p>
            <p class="text-xs font-medium text-amber-600 mt-1">Status: ${alert.status}</p>
            <p class="text-[10px] text-gray-400 mt-2 font-mono">Triggered: ${new Date(alert.createdAt).toLocaleTimeString()}</p>
          </div>
        `)
        .addTo(layerGroup);
    });

    // 4. Focus / Pan logic
    if (selectedGuardId) {
      const selectedGuard = guards.find((g) => g.uid === selectedGuardId);
      if (selectedGuard && selectedGuard.latitude !== undefined && selectedGuard.longitude !== undefined) {
        map.setView([selectedGuard.latitude, selectedGuard.longitude], 15);
        return;
      }
    }

    if (selectedSiteId) {
      const selectedSite = sites.find((s) => s.id === selectedSiteId);
      if (selectedSite) {
        map.setView([selectedSite.latitude, selectedSite.longitude], 15);
        return;
      }
    }

    // Auto-fit bounds if we have pins and no specific focal target is set
    if (bounds.length > 0) {
      map.fitBounds(L.latLngBounds(bounds), { padding: [50, 50], maxZoom: 15 });
    }
  }, [sites, guards, alerts, selectedSiteId, selectedGuardId]);

  return (
    <div className="relative border border-gray-150 rounded-xl overflow-hidden shadow-sm bg-slate-50">
      <div ref={mapContainerRef} className={heightClass} />
      
      {/* Dynamic Overlay HUD Legenda */}
      <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur px-3 py-2 rounded-lg shadow border border-gray-200/80 z-[1000] text-[11px] font-sans flex items-center gap-4">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse border border-white shadow-sm inline-block"></span>
          <span className="text-gray-600 font-medium">Sites (Geofence)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-indigo-600 border border-white shadow-sm inline-block"></span>
          <span className="text-gray-600 font-medium">Active Guard</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping border border-white shadow-sm inline-block"></span>
          <span className="text-rose-600 font-semibold uppercase tracking-wide">Active Alert</span>
        </div>
      </div>
    </div>
  );
};
