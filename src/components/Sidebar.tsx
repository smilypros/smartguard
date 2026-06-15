import React, { useState } from "react";
import { useAuth } from "../context/AuthContext";
import { 
  Shield, 
  Users, 
  MapPin, 
  AlertTriangle, 
  FileText, 
  User, 
  LogOut, 
  Menu, 
  X, 
  Radio, 
  Calendar,
  Activity
} from "lucide-react";
import { AboutAppModal } from "./AboutAppModal";

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  role: "admin" | "guard";
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, role }) => {
  const { userProfile, logout, updateUserStatus } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [showAbout, setShowAbout] = useState(false);

  const toggleSidebar = () => setIsOpen(!isOpen);

  const handleTabClick = (tabId: string) => {
    setActiveTab(tabId);
    setIsOpen(false); // Close on mobile navigation action
  };

  const menuItems = role === "admin" 
    ? [
        { id: "dashboard", label: "Overview", icon: Activity },
        { id: "map", label: "Live Watch Map", icon: MapPin },
        { id: "guards", label: "Guard Node Management", icon: Users },
        { id: "alerts", label: "Alert Control Desk", icon: AlertTriangle },
        { id: "reports", label: "SaaS PDF Reports", icon: FileText },
      ]
    : [
        { id: "dashboard", label: "Guard Terminal", icon: Radio },
        { id: "patrol", label: "Patrol Checkpoints", icon: Calendar },
        { id: "records", label: "Attendance Logs", icon: FileText },
      ];

  const handleStatusToggle = () => {
    if (!userProfile) return;
    const newStatus = userProfile.status === "online" ? "offline" : "online";
    updateUserStatus(newStatus);
  };

  return (
    <>
      {/* Mobile Top Header Banner with Navigation Toggle */}
      <div className="md:hidden flex items-center justify-between bg-slate-900 border-b border-slate-800 text-white px-5 py-3.5 z-40 relative">
        <div className="flex items-center gap-2">
          <div className="bg-emerald-500/10 p-1.5 rounded-lg border border-emerald-500/30 text-emerald-400">
            <Shield className="w-5 h-5" />
          </div>
          <span className="font-bold tracking-tight text-md">SMART GUARD</span>
          <span className="text-[9px] bg-slate-800 text-slate-400 border border-slate-700 px-1.5 py-0.2 rounded font-mono uppercase font-semibold">
            MVP
          </span>
        </div>
        <button 
          onClick={toggleSidebar}
          className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
        >
          {isOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
        </button>
      </div>

      {/* Actual Sidebar Drawer */}
      <div className={`
        fixed inset-y-0 left-0 bg-slate-900 border-r border-slate-800 text-slate-300 w-64 transform transition-transform duration-300 ease-in-out z-50 flex flex-col justify-between
        md:translate-x-0 md:static md:h-screen
        ${isOpen ? "translate-x-0" : "-translate-x-full"}
      `}>
        {/* Header Branding */}
        <div>
          <div className="p-6 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-8 h-8 bg-indigo-600 rounded flex items-center justify-center shadow-lg">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="text-xl font-bold text-white tracking-tight block leading-none">SMART GUARD</span>
              </div>
            </div>
            <button md-hidden="true" onClick={toggleSidebar} className="md:hidden text-slate-400 hover:text-white">
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Current Auth Owner Info Profile Card */}
          <div className="p-4 border-b border-slate-800 bg-slate-950/20">
            <div className="flex items-center space-x-3">
              <div className="flex-shrink-0 relative">
                <div className="w-10 h-10 rounded-full bg-slate-700 flex items-center justify-center font-bold text-xs uppercase border border-slate-600 text-white">
                  {userProfile?.displayName ? userProfile.displayName.substring(0, 2).toUpperCase() : "JD"}
                </div>
                {role === "guard" && (
                  <span className="absolute -bottom-0.5 -right-0.5 flex h-3 w-3">
                    <span className={`animate-ping absolute inline-flex h-full w-full rounded-full ${userProfile?.status === "online" ? "bg-emerald-400" : "bg-slate-450"} opacity-75`}></span>
                    <span className={`relative inline-flex rounded-full h-3 w-3 ${userProfile?.status === "online" ? "bg-emerald-500" : "bg-slate-500"} border border-slate-900`}></span>
                  </span>
                )}
              </div>
              <div className="flex-1 overflow-hidden">
                <p className="text-sm font-semibold text-white truncate leading-tight">
                  {userProfile?.displayName || "James Dalton"}
                </p>
                <p className="text-xs text-slate-500 mt-0.5 uppercase tracking-wider font-semibold font-mono text-[10px]">
                  {role === "admin" ? "Chief Admin" : "Guard Sentinel"}
                </p>
              </div>
            </div>

            {/* Quick Status Toggle Control (For Guard checks) */}
            {role === "guard" && (
              <div className="mt-3 p-2 bg-slate-950/40 border border-slate-800/80 rounded-lg flex items-center justify-between">
                <span className="text-[11px] text-slate-400 font-medium">Duty Status:</span>
                <button 
                  onClick={handleStatusToggle}
                  className={`
                    px-2.5 py-1 text-[10px] font-bold tracking-tight rounded-md border flex items-center gap-1 transition-all duration-200
                    ${userProfile?.status === "online" 
                      ? "bg-slate-800 text-emerald-400 border-emerald-500/20 hover:bg-slate-700" 
                      : "bg-slate-800 text-slate-400 border-slate-700 hover:bg-slate-700"}
                  `}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${userProfile?.status === "online" ? "bg-emerald-400 animate-pulse" : "bg-slate-500"}`}></span>
                  {userProfile?.status === "online" ? "ONLINE" : "OFFLINE"}
                </button>
              </div>
            )}
          </div>

          {/* Nav List Groups */}
          <nav className="flex-1 p-4 space-y-2">
            {menuItems.map((item) => {
              const IconComponent = item.icon;
              const isSelected = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleTabClick(item.id)}
                  className={`
                    w-full flex items-center space-x-3 p-3 rounded-lg text-left text-sm font-medium transition-all duration-150
                    ${isSelected 
                      ? "bg-indigo-600 text-white shadow-sm" 
                      : "text-slate-300 hover:bg-slate-800 hover:text-white"}
                  `}
                >
                  <IconComponent className="w-5 h-5 flex-shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Action Bottom Section / About App & Sign Out */}
        <div className="p-4 border-t border-slate-800 bg-slate-1050 space-y-2">
          
          {/* AET About Button Trigger */}
          <button
            onClick={() => setShowAbout(true)}
            className="w-full flex items-center gap-3 p-2.5 rounded-xl text-left text-slate-300 hover:text-white bg-slate-950/40 hover:bg-slate-850/60 border border-slate-800 hover:border-indigo-505/30 transition-all duration-150 cursor-pointer"
          >
            <div className="w-7 h-7 bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 rounded-lg flex items-center justify-center font-black text-[9px]">
              AET
            </div>
            <div>
              <span className="block text-[11px] font-extrabold tracking-wide uppercase text-white leading-tight">About Smart Guard</span>
              <span className="block text-[8px] text-slate-500 mt-0.5 leading-none">Powered by Automation Empire</span>
            </div>
          </button>

          <button
            onClick={() => {
              if (window.confirm("Are you sure you want to exit the secure session?")) {
                logout();
              }
            }}
            className="w-full flex items-center space-x-3 p-2.5 text-slate-400 hover:text-white hover:bg-slate-800/40 rounded-xl text-xs font-medium transition-all duration-150 cursor-pointer"
          >
            <LogOut className="w-4 h-4 flex-shrink-0" />
            <span>Sign Out Terminal</span>
          </button>
        </div>
      </div>

      <AboutAppModal isOpen={showAbout} onClose={() => setShowAbout(false)} />

      {/* Backdrop for mobile overlays */}
      {isOpen && (
        <div 
          onClick={toggleSidebar}
          className="fixed inset-0 bg-black/60 z-30 md:hidden backdrop-blur-xs transition-opacity"
        />
      )}
    </>
  );
};
