/**
 * Smart Guard Security MVP - Type Definitions
 */

export type UserRole = "admin" | "guard";
export type GuardStatus = "online" | "offline";
export type AlertType = "sos" | "geofence_violation" | "missed_wellness";
export type AlertStatus = "active" | "resolved";
export type CheckinStatus = "inside" | "outside";
export type PatrolStatus = "started" | "completed";
export type WellnessStatus = "pending" | "confirmed" | "missed";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: GuardStatus;
  siteId?: string;
  siteName?: string;
  phoneNumber?: string;
  createdAt: string; // ISO String or Server Timestamp representation
  lastActive: string;
  latitude?: number;
  longitude?: number;
}

export interface SecuritySite {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  radius: number; // in meters
  createdAt: string;
  checkpoints: string[]; // List of checkpoint names/identifiers
}

export interface AttendanceCheckin {
  id: string;
  guardId: string;
  guardName: string;
  siteId: string;
  siteName: string;
  checkInTime: string;
  checkOutTime?: string;
  status: CheckinStatus;
  latitude: number;
  longitude: number;
}

export interface SecurityAlert {
  id: string;
  guardId: string;
  guardName: string;
  siteId?: string;
  siteName?: string;
  type: AlertType;
  status: AlertStatus;
  resolvedBy?: string;
  resolvedAt?: string;
  notes?: string;
  latitude?: number;
  longitude?: number;
  createdAt: string;
}

export interface SitePatrol {
  id: string;
  guardId: string;
  guardName: string;
  siteId: string;
  siteName: string;
  status: PatrolStatus;
  scannedCheckpoints: string[];
  totalCheckpointsCount: number;
  scannedLogs?: any[];
  createdAt: string;
  completedAt?: string;
}

export interface WellnessCheck {
  id: string;
  guardId: string;
  guardName: string;
  siteId: string;
  siteName: string;
  status: WellnessStatus;
  requestedAt: string;
  confirmedAt?: string;
}
