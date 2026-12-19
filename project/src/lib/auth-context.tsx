"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import type { SafeUser } from "@/types/hotel";
import { supabaseBrowser } from "@/lib/supabase";

type AuthSource = "supabase" | "local" | null;

interface AuthContextType {
  user: SafeUser | null;
  isLoading: boolean;
  login: (user: SafeUser, source?: Exclude<AuthSource, null>) => void;
  clearUser: () => void;
  logout: () => Promise<void>;
  updateUser: (user: Partial<SafeUser>) => void;
  refreshUserData: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  isLoading: true,
  login: () => {},
  clearUser: () => {},
  logout: async () => {},
  updateUser: () => {},
  refreshUserData: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<SafeUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  // Track which auth mechanism owns the current session so stale Supabase events
  // cannot accidentally wipe a valid local JWT cookie.
  const authSourceRef = useRef<AuthSource>(null);

  const mapSupabaseUserToSafeUser = (sbUser: any): SafeUser | null => {
    if (!sbUser) return null;
    return {
      id: sbUser.id,
      email: sbUser.email || "",
      full_name:
        sbUser.user_metadata?.full_name ||
        sbUser.email?.split("@")[0] ||
        "User",
      phone: sbUser.user_metadata?.phone || "",
      role: sbUser.user_metadata?.role || "CUSTOMER",
      is_active: sbUser.user_metadata?.is_active ?? true,
      created_at: sbUser.created_at || new Date().toISOString(),
      updated_at: sbUser.updated_at || new Date().toISOString(),
      loyalty_points: sbUser.user_metadata?.loyalty_points ?? 0,
    };
  };

  const fetchUserData = useCallback(async (userId: string) => {
    try {
      const { data, error } = await supabaseBrowser
        .from("users")
        .select(
          "id, email, full_name, phone, role, is_active, created_at, updated_at, loyalty_points"
        )
        .eq("id", userId)
        .single();

      if (!error && data) {
        setUser((prev) =>
          prev && prev.id === userId ? { ...prev, ...data } : prev
        );
      } else if (error) {
        console.error("Failed to fetch user profile:", error);
      }
    } catch (error) {
      console.error("fetchUserData error:", error);
    }
  }, []);

  const syncWithServerCookie = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.user) {
          setUser(data.user);
          if (authSourceRef.current !== "supabase") {
            authSourceRef.current = "local";
          }
          if (data.user.id) {
            await fetchUserData(data.user.id);
          }
          return true;
        }
      }

      if (res.status === 401) {
        // Attempt to re-sync from an active Supabase session before clearing client state.
        const {
          data: { session },
        } = await supabaseBrowser.auth.getSession();
        if (session) {
          const syncRes = await fetch("/api/auth/session", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ session }),
          });
          if (syncRes.ok) {
            const syncData = await syncRes.json();
            authSourceRef.current = "supabase";
            setUser(syncData.user);
            await fetchUserData(session.user.id);
            return true;
          }
        }

        authSourceRef.current = null;
        setUser(null);
        return false;
      }
    } catch (error) {
      console.error("Session sync check failed:", error);
    }
    return false;
  }, [fetchUserData]);

  useEffect(() => {
    let mounted = true;

    const initAuth = async () => {
      try {
        // Prefer the authoritative server auth cookie first so a leftover Supabase
        // session in localStorage cannot override a newer local staff/user login.
        const meRes = await fetch("/api/auth/me", {
          cache: "no-store",
          credentials: "same-origin",
        });
        if (meRes.ok) {
          const meData = await meRes.json();
          if (!mounted) return;
          if (meData?.user) {
            setUser(meData.user);
            const {
              data: { session },
            } = await supabaseBrowser.auth.getSession();
            authSourceRef.current =
              session?.user?.id === meData.user.id ? "supabase" : "local";
            await fetchUserData(meData.user.id);
            return;
          }
        }

        // Fallback: no valid server cookie yet, try syncing an active Supabase session.
        const {
          data: { session },
        } = await supabaseBrowser.auth.getSession();
        if (session) {
          const res = await fetch("/api/auth/session", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ session }),
          });
          if (!mounted) return;
          authSourceRef.current = "supabase";
          if (res.ok) {
            const data = await res.json();
            setUser(data.user);
          } else {
            setUser(mapSupabaseUserToSafeUser(session.user));
          }
          await fetchUserData(session.user.id);
        } else if (mounted) {
          authSourceRef.current = null;
          setUser(null);
        }
      } catch (error) {
        console.error("Auth initialization failed:", error);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void initAuth();

    const {
      data: { subscription },
    } = supabaseBrowser.auth.onAuthStateChange(async (event, session) => {
      if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
        // Do not let a leftover Supabase session overwrite an active local JWT login.
        if (authSourceRef.current === "local" && event === "TOKEN_REFRESHED") {
          return;
        }
        if (session) {
          const res = await fetch("/api/auth/session", {
            method: "POST",
            credentials: "same-origin",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ session }),
          });
          authSourceRef.current = "supabase";
          if (res.ok) {
            const data = await res.json();
            setUser(data.user);
          } else {
            setUser(mapSupabaseUserToSafeUser(session.user));
          }
          await fetchUserData(session.user.id);
        }
      } else if (event === "SIGNED_OUT") {
        // Only clear the server cookie when Supabase owns the current session.
        if (authSourceRef.current !== "supabase") {
          return;
        }
        await fetch("/api/auth/session", {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ session: null }),
        });
        authSourceRef.current = null;
        setUser(null);
        setIsLoading(false);
      }
    });

    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void syncWithServerCookie();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      mounted = false;
      subscription.unsubscribe();
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [fetchUserData, syncWithServerCookie]);

  const login = useCallback(
    (userData: SafeUser, source: Exclude<AuthSource, null> = "local") => {
      authSourceRef.current = source;
      setUser(userData);
      if (source === "local") {
        // Clear any leftover Supabase session locally so it cannot interfere later.
        void supabaseBrowser.auth.signOut({ scope: "local" }).catch(() => {});
      }
    },
    []
  );

  const clearUser = useCallback(() => {
    authSourceRef.current = null;
    setUser(null);
  }, []);

  const logout = async () => {
    try {
      authSourceRef.current = null;
      await supabaseBrowser.auth.signOut().catch(() => {});
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
      setUser(null);
      window.location.href = "/login";
    } catch (error) {
      console.error("Failed to logout:", error);
    }
  };

  const updateUser = (updates: Partial<SafeUser>) => {
    if (user) {
      setUser({ ...user, ...updates });
    }
  };

  const refreshUserData = async () => {
    if (user?.id) {
      await fetchUserData(user.id);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        login,
        clearUser,
        logout,
        updateUser,
        refreshUserData,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
