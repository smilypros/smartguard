import React from "react";
import { Info, Phone, MessageSquare, ExternalLink, Shield } from "lucide-react";

interface AboutAppModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const AboutAppModal: React.FC<AboutAppModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
      <div className="bg-white rounded-3xl max-w-md w-full border border-slate-150 shadow-2xl overflow-hidden flex flex-col relative transform transition-all duration-300">
        
        {/* Glow Effects */}
        <div className="absolute top-0 right-0 w-48 h-48 bg-indigo-500/10 rounded-full blur-3xl -z-10"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-emerald-500/10 rounded-full blur-3xl -z-10"></div>

        {/* Header Block */}
        <div className="bg-slate-950 text-white p-6 relative">
          <div className="relative z-10 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="bg-indigo-500/10 p-1.5 rounded-lg border border-indigo-500/30 text-indigo-400">
                <Shield className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm tracking-tight uppercase">System Information</h3>
                <span className="text-[10px] text-indigo-400 font-mono font-bold tracking-wider block">SMARTGUARD SECURITY PLATFORM</span>
              </div>
            </div>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-white transition-colors cursor-pointer text-xs font-bold px-2.5 py-1 bg-slate-800 rounded-lg hover:bg-slate-700"
            >
              ✕ Close
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 flex-1 overflow-y-auto max-h-[75vh]">
          
          {/* Logo Brand Animation Sphere */}
          <div className="text-center space-y-3">
            <div className="inline-flex justify-center items-center bg-slate-950 p-6 rounded-2xl shadow-xl border border-slate-8 w-44 h-44 mx-auto hover:scale-105 transition-transform duration-300">
              {/* High-fidelity Vector SVG replica of AET (Automation Empire Technologies) */}
              <svg viewBox="0 0 200 200" className="w-full h-full text-indigo-500" fill="none" xmlns="http://www.w3.org/2000/svg">
                {/* Defs for glossy metal and futuristic gradients */}
                <defs>
                  <linearGradient id="blueGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#00E5FF" />
                    <stop offset="100%" stopColor="#0072FF" />
                  </linearGradient>
                  <linearGradient id="silverGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#FFFFFF" />
                    <stop offset="40%" stopColor="#E0E0E0" />
                    <stop offset="100%" stopColor="#9E9E9E" />
                  </linearGradient>
                  <linearGradient id="ringGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#0072FF" stopOpacity="0.1" />
                    <stop offset="50%" stopColor="#00E5FF" stopOpacity="0.8" />
                    <stop offset="100%" stopColor="#0072FF" stopOpacity="0.1" />
                  </linearGradient>
                </defs>

                {/* Ascending Empire Tech Bars (3D bar chart layout) */}
                {/* Bar 1 (Left, Silver Gradient) */}
                <path d="M75 110 V70 Q75 67 78 67 H88 Q91 67 91 70 V110 Z" fill="url(#silverGrad)" />
                {/* Bar 2 (Middle, Polished Dark Silver) */}
                <path d="M96 110 V55 Q96 52 99 52 H109 Q112 52 112 55 V110 Z" fill="url(#silverGrad)" opacity="0.85" />
                {/* Bar 3 (Right, Electric Blue Gradient) */}
                <path d="M117 110 V40 Q117 37 120 37 H130 Q133 37 133 40 V110 Z" fill="url(#blueGrad)" />

                {/* Futuristic Orbit Swoop Ring */}
                {/* Back part of ring (drawn lower opacity behind) */}
                <path d="M45 95 C 45 70, 165 70, 165 95" stroke="url(#ringGrad)" strokeWidth="3.5" fill="none" opacity="0.4" />
                {/* Front part of ring (sweeping over the bars) */}
                <path d="M40 95 C 40 120, 160 120, 160 95 C 160 85, 125 75, 95 85" stroke="url(#ringGrad)" strokeWidth="4" strokeLinecap="round" fill="none" />

                {/* Satellite Tech Orb (Glowing sphere on the orbital path) */}
                <circle cx="152" cy="85" r="7.5" fill="url(#blueGrad)" filter="drop-shadow(0px 0px 8px #00E5FF)" />
                <circle cx="150" cy="83" r="3" fill="#FFFFFF" opacity="0.8" />

                {/* Bold, heavy, techno-futuristic AET Letters */}
                <text x="100" y="145" textAnchor="middle" fontFamily="'Inter', system-ui, sans-serif" fontWeight="900" fontSize="24" fill="url(#silverGrad)" letterSpacing="1.5">
                  AET
                </text>

                {/* Subtle support line */}
                <line x1="45" y1="162" x2="155" y2="162" stroke="#475569" strokeWidth="1" strokeDasharray="3 3" opacity="0.5" />

                {/* Automation Empire Credits */}
                <text x="100" y="176" textAnchor="middle" fontFamily="'Inter', system-ui, sans-serif" fontWeight="800" fontSize="7" fill="#94A3B8" letterSpacing="2.5">
                  AUTOMATION EMPIRE
                </text>
                <text x="100" y="186" textAnchor="middle" fontFamily="'Inter', system-ui, sans-serif" fontWeight="700" fontSize="6.5" fill="#38BDF8" letterSpacing="1.5">
                  TECHNOLOGIES
                </text>
              </svg>
            </div>
            
            <div className="space-y-1">
              <h4 className="font-extrabold text-slate-900 text-sm tracking-tight">Automation Empire Technologies</h4>
              <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest font-mono">✦ Powered & Built by AET ✦</p>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-150 rounded-2xl p-4.5 space-y-3">
            <h5 className="font-extrabold text-slate-800 text-xs flex items-center gap-1.5 uppercase tracking-wide">
              <Info className="w-4 h-4 text-indigo-600" />
              <span>About Smart Guard</span>
            </h5>
            <p className="text-xs text-slate-650 leading-relaxed font-semibold">
              Smart Guard is a next-generation security operations MVP. Powered by high-durability cloud data synchronization, GPS guard tracking, optical QR patrol validation, and circular geofencing checks, and safety watchdog schedules.
            </p>
          </div>

          {/* Contact Developer channels */}
          <div className="space-y-3">
            <span className="text-[10px] font-extrabold text-gray-400 font-mono uppercase tracking-widest block border-b pb-1">
              Developer Helpdesk Contacts
            </span>
            
            {/* Call or WhatsApp direct CTA grid */}
            <div className="grid grid-cols-1 gap-2.5">
              <a
                href="tel:0771914556"
                className="flex items-center justify-between p-3.5 bg-white border border-slate-250 hover:border-indigo-300 hover:bg-slate-50 rounded-xl transition duration-150 shadow-3xs cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="bg-indigo-50 p-2 rounded-lg text-indigo-650">
                    <Phone className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-slate-800 block">Express Call Support</span>
                    <span className="text-[10px] text-slate-400 font-mono block">0771914556</span>
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              </a>

              <a
                href="https://wa.me/256771914556"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-3.5 bg-white border border-slate-250 hover:border-emerald-300 hover:bg-emerald-50/20 rounded-xl transition duration-150 shadow-3xs cursor-pointer"
              >
                <div className="flex items-center gap-2.5">
                  <div className="bg-emerald-50 p-2 rounded-lg text-emerald-650">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold text-slate-800 block">Direct Chat WhatsApp</span>
                    <span className="text-[10px] text-slate-400 font-mono block">0771914556</span>
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
              </a>

              <a
                href="https://whatsapp.com/channel/0029Va9cXeg9Gv7ZKINW8r45"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between p-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl transition duration-150 shadow-md cursor-pointer group"
              >
                <div className="flex items-center gap-2.5">
                  <div className="bg-white/10 p-2 rounded-lg text-white">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-xs font-extrabold block text-white">Follow Official WA Channel</span>
                    <span className="text-[10px] text-indigo-200 font-medium block">Get real-time updates & support</span>
                  </div>
                </div>
                <ExternalLink className="w-4 h-4 text-indigo-200 group-hover:text-white transition-colors" />
              </a>
            </div>
          </div>

        </div>

        {/* Footer info */}
        <div className="bg-slate-100 px-6 py-4.5 border-t border-slate-200 text-center text-[10px] text-gray-500 font-bold uppercase tracking-wider">
          © {new Date().getFullYear()} Automation Empire Technologies. All rights reserved.
        </div>

      </div>
    </div>
  );
};
