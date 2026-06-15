import React, { createContext, useContext, useEffect, useState } from "react";
import { 
  onAuthStateChanged, 
  signInWithPopup, 
  GoogleAuthProvider, 
  signOut, 
  User as FirebaseUser 
} from "firebase/auth";
import { doc, getDoc, setDoc, updateDoc, serverTimestamp } from "firebase/firestore";
import { auth, db, handleFirestoreError, OperationType } from "../firebase";
import { UserProfile, UserRole } from "../types";

interface AuthContextType {
  user: FirebaseUser | null;
  userProfile: UserProfile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
  updateUserRole: (role: UserRole) => Promise<void>;
  updateUserStatus: (status: "online" | "offline") => Promise<void>;
  updateUserCoords: (lat: number, lng: number) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // Sync auth state and Firestore User profile
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        try {
          const userDocRef = doc(db, "users", currentUser.uid);
          const userDocSnap = await getDoc(userDocRef);

          if (userDocSnap.exists()) {
            const data = userDocSnap.data();
            const profile: UserProfile = {
              uid: currentUser.uid,
              email: currentUser.email || "",
              displayName: currentUser.displayName || "Guard Node",
              role: data.role || "guard",
              status: "online", // Set to online upon signing in
              siteId: data.siteId,
              siteName: data.siteName,
              phoneNumber: data.phoneNumber || "",
              createdAt: data.createdAt ? data.createdAt.toString() : new Date().toISOString(),
              lastActive: new Date().toISOString(),
              latitude: data.latitude,
              longitude: data.longitude,
            };

            // Update status & last active in background
            try {
              await updateDoc(userDocRef, {
                status: "online",
                lastActive: serverTimestamp()
              });
            } catch (err) {
              console.warn("Failed to update status in Firestore:", err);
            }

            setUserProfile(profile);
          } else {
            // Document does not exist, provision user profile
            // Bootstrap administrator role if email matches zhuwaoabel@gmail.com
            const isEmailAdmin = currentUser.email?.toLowerCase() === "zhuwaoabel@gmail.com";
            const role: UserRole = isEmailAdmin ? "admin" : "guard";

            const newProfile: UserProfile = {
              uid: currentUser.uid,
              email: currentUser.email || "",
              displayName: currentUser.displayName || "Security Guard",
              role: role,
              status: "online",
              phoneNumber: currentUser.phoneNumber || "",
              createdAt: new Date().toISOString(),
              lastActive: new Date().toISOString()
            };

            try {
              await setDoc(userDocRef, {
                uid: newProfile.uid,
                email: newProfile.email,
                displayName: newProfile.displayName,
                role: newProfile.role,
                status: "online",
                phoneNumber: newProfile.phoneNumber,
                createdAt: serverTimestamp(),
                lastActive: serverTimestamp()
              });
            } catch (err) {
              handleFirestoreError(err, OperationType.CREATE, `users/${currentUser.uid}`);
            }

            setUserProfile(newProfile);
          }
        } catch (error) {
          console.error("Error setting up user profile:", error);
        }
      } else {
        setUserProfile(null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    setLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error) {
      console.error("Google login failed: ", error);
      setLoading(false);
      throw error;
    }
  };

  const logout = async () => {
    setLoading(true);
    if (user) {
      // Mark as offline in Firestore before logging out
      try {
        const userDocRef = doc(db, "users", user.uid);
        await updateDoc(userDocRef, {
          status: "offline",
          lastActive: serverTimestamp()
        });
      } catch (e) {
        console.warn("Offline write failed: ", e);
      }
    }
    try {
      await signOut(auth);
      setUser(null);
      setUserProfile(null);
    } catch (e) {
      console.error("Logout failed: ", e);
    } finally {
      setLoading(false);
    }
  };

  const updateUserRole = async (role: UserRole) => {
    if (!user) throw new Error("No authenticated user.");
    const userDocRef = doc(db, "users", user.uid);
    try {
      await updateDoc(userDocRef, {
        role: role,
        lastActive: serverTimestamp()
      });
      setUserProfile((prev) => prev ? { ...prev, role } : null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const updateUserStatus = async (status: "online" | "offline") => {
    if (!user) return;
    const userDocRef = doc(db, "users", user.uid);
    try {
      await updateDoc(userDocRef, {
        status: status,
        lastActive: serverTimestamp()
      });
      setUserProfile((prev) => prev ? { ...prev, status } : null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const updateUserCoords = async (lat: number, lng: number) => {
    if (!user) return;
    const userDocRef = doc(db, "users", user.uid);
    try {
      await updateDoc(userDocRef, {
        latitude: lat,
        longitude: lng,
        lastActive: serverTimestamp()
      });
      setUserProfile((prev) => prev ? { ...prev, latitude: lat, longitude: lng } : null);
    } catch (err) {
      console.warn("Failed silent coordinate write to Firestore:", err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userProfile,
        loading,
        signInWithGoogle,
        logout,
        updateUserRole,
        updateUserStatus,
        updateUserCoords,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
